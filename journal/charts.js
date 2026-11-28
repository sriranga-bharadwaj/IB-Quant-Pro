/* Tidemark charts: small dependency-free SVG helpers. */
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';

  function svg(w, h) {
    const s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', `0 0 ${w} ${h}`);
    s.setAttribute('class', 'chart');
    s.setAttribute('preserveAspectRatio', 'none');
    return s;
  }
  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function scale(min, max, a, b) { const d = max - min || 1; return v => a + (v - min) / d * (b - a); }

  // Line/area chart of values with zero line. points: [{x:label, y:number}]
  function line(host, points, opts = {}) {
    host.innerHTML = '';
    if (!points.length) { host.innerHTML = '<div class="empty">No trades in this range yet.</div>'; return; }
    const W = 640, H = opts.h || 220, P = { l: 52, r: 12, t: 12, b: 22 };
    const s = svg(W, H); s.style.height = H + 'px';
    const ys = points.map(p => p.y);
    let min = Math.min(0, ...ys), max = Math.max(0, ...ys);
    if (opts.base != null) { // balance curve: fit data plus the start balance, not zero
      min = Math.min(opts.base, ...ys); max = Math.max(opts.base, ...ys);
      const pad = (max - min || Math.abs(max) * 0.01 || 1) * 0.12; min -= pad; max += pad;
    }
    const X = scale(0, Math.max(points.length - 1, 1), P.l, W - P.r);
    const Y = scale(min, max, H - P.b, P.t);
    // grid
    for (let i = 0; i <= 3; i++) {
      const v = min + (max - min) * i / 3, y = Y(v);
      el('line', { x1: P.l, x2: W - P.r, y1: y, y2: y, stroke: '#1e2026', 'stroke-width': 1 }, s);
      const t = el('text', { x: P.l - 8, y: y + 3, 'text-anchor': 'end' }, s); t.textContent = money(v);
    }
    const ref = opts.base != null ? opts.base : 0;
    el('line', { x1: P.l, x2: W - P.r, y1: Y(ref), y2: Y(ref), stroke: '#3a3d47', 'stroke-dasharray': '3 4' }, s);
    const last = ys[ys.length - 1];
    const col = opts.color || (last >= 0 ? '#2ed47a' : '#ff4d57');
    const id = 'g' + Math.random().toString(36).slice(2, 7);
    const grad = el('linearGradient', { id, x1: 0, x2: 0, y1: 0, y2: 1 }, el('defs', {}, s));
    el('stop', { offset: 0, 'stop-color': col, 'stop-opacity': .28 }, grad);
    el('stop', { offset: 1, 'stop-color': col, 'stop-opacity': 0 }, grad);
    const d = points.map((p, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p.y).toFixed(1)).join(' ');
    el('path', { d: d + ` L${X(points.length - 1)} ${Y(min)} L${X(0)} ${Y(min)} Z`, fill: `url(#${id})` }, s);
    el('path', { d, fill: 'none', stroke: col, 'stroke-width': 2, 'vector-effect': 'non-scaling-stroke', 'stroke-linejoin': 'round' }, s);
    // x labels: first / last
    [0, points.length - 1].forEach((i, k) => {
      const t = el('text', { x: X(i), y: H - 6, 'text-anchor': k ? 'end' : 'start' }, s); t.textContent = points[i].x;
    });
    // hover dots with tooltips
    points.forEach((p, i) => {
      const c = el('circle', { cx: X(i), cy: Y(p.y), r: points.length > 60 ? 0 : 3, fill: col }, s);
      const tt = el('title', {}, c); tt.textContent = `${p.x}: ${money(p.y)}${p.note ? ' · ' + p.note : ''}`;
    });
    host.appendChild(s);
  }

  // Bars around zero. points: [{x, y}]
  function bars(host, points, opts = {}) {
    host.innerHTML = '';
    if (!points.length) { host.innerHTML = '<div class="empty">Nothing to chart yet.</div>'; return; }
    const W = 640, H = opts.h || 200, P = { l: 52, r: 8, t: 10, b: 22 };
    const s = svg(W, H); s.style.height = H + 'px';
    const ys = points.map(p => p.y);
    const min = Math.min(0, ...ys), max = Math.max(0, ...ys);
    const Y = scale(min, max, H - P.b, P.t);
    const bw = (W - P.l - P.r) / points.length;
    el('line', { x1: P.l, x2: W - P.r, y1: Y(0), y2: Y(0), stroke: '#3a3d47' }, s);
    [max, min].forEach(v => { if (v) { const t = el('text', { x: P.l - 8, y: Y(v) + 3, 'text-anchor': 'end' }, s); t.textContent = money(v); } });
    points.forEach((p, i) => {
      const y0 = Y(0), y1 = Y(p.y);
      const r = el('rect', {
        x: P.l + i * bw + bw * 0.18, width: Math.max(bw * 0.64, 1),
        y: Math.min(y0, y1), height: Math.max(Math.abs(y1 - y0), 1),
        rx: Math.min(3, bw * 0.2), fill: p.y >= 0 ? '#2ed47a' : '#ff4d57'
      }, s);
      el('title', {}, r).textContent = `${p.x}: ${money(p.y)}`;
    });
    const step = Math.ceil(points.length / 8);
    points.forEach((p, i) => {
      if (i % step) return;
      const t = el('text', { x: P.l + i * bw + bw / 2, y: H - 6, 'text-anchor': 'middle' }, s); t.textContent = p.x;
    });
    host.appendChild(s);
  }

  // Scatter: duration (min) vs P&L
  function scatter(host, pts) {
    host.innerHTML = '';
    if (!pts.length) { host.innerHTML = '<div class="empty">Add entry and exit times to see duration.</div>'; return; }
    const W = 640, H = 200, P = { l: 52, r: 10, t: 10, b: 22 };
    const s = svg(W, H); s.style.height = H + 'px';
    const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
    const X = scale(0, Math.max(...xs, 1), P.l, W - P.r);
    const Y = scale(Math.min(0, ...ys), Math.max(0, ...ys), H - P.b, P.t);
    el('line', { x1: P.l, x2: W - P.r, y1: Y(0), y2: Y(0), stroke: '#3a3d47', 'stroke-dasharray': '3 4' }, s);
    pts.forEach(p => {
      const c = el('circle', { cx: X(p.x), cy: Y(p.y), r: 5, fill: p.y >= 0 ? '#2ed47a' : '#ff4d57', 'fill-opacity': .75 }, s);
      el('title', {}, c).textContent = `${p.label}: ${p.x} min, ${money(p.y)}`;
    });
    const t1 = el('text', { x: P.l, y: H - 6 }, s); t1.textContent = '0 min';
    const t2 = el('text', { x: W - P.r, y: H - 6, 'text-anchor': 'end' }, s); t2.textContent = Math.max(...xs) + ' min';
    host.appendChild(s);
  }

  // Donut ring for a 0..1 value
  function ring(v, color) {
    const r = 18, c = 2 * Math.PI * r, f = Math.max(0, Math.min(1, v)) * c;
    return `<svg class="ring" viewBox="0 0 46 46"><circle cx="23" cy="23" r="${r}" fill="none" stroke="#1f2127" stroke-width="5"/>` +
      `<circle cx="23" cy="23" r="${r}" fill="none" stroke="${color || '#8b6cff'}" stroke-width="5" stroke-linecap="round" ` +
      `stroke-dasharray="${f} ${c}" transform="rotate(-90 23 23)"/></svg>`;
  }

  function money(v, dp) {
    const a = Math.abs(v), sign = v < 0 ? '-' : '';
    if (dp == null && a >= 10000) return sign + '$' + (a / 1000).toFixed(1) + 'k';
    return sign + '$' + a.toLocaleString(undefined, { minimumFractionDigits: dp ?? 0, maximumFractionDigits: dp ?? 0 });
  }

  window.Charts = { line, bars, scatter, ring, money };
})();
