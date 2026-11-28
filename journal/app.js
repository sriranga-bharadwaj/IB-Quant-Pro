/* Tidemark app: views and interactions. */
(function () {
  'use strict';
  const db = TM.load();
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (v, dp = 2) => Charts.money(v, dp);
  const pct = v => (v * 100).toFixed(1) + '%';
  const cls = v => v > 0 ? 'pos' : v < 0 ? 'neg' : '';
  const today = () => TM.localISO();
  const src = id => TM.img[id] || '';
  const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  const LOGO = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none"><path d="M3 16.5c2.2 0 2.2-2 4.5-2s2.3 2 4.5 2 2.2-2 4.5-2 2.3 2 4.5 2" stroke="#8b6cff" stroke-width="2" stroke-linecap="round"/><path d="M5 11l4-5 4 3 6-6" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="19" cy="3" r="1.6" fill="#b9a6ff"/></svg>`;
  $$('[data-logo]').forEach(e => e.innerHTML = LOGO);

  const ICON = {
    dash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="9" rx="2"/><rect x="14" y="3" width="7" height="5" rx="2"/><rect x="14" y="12" width="7" height="9" rx="2"/><rect x="3" y="16" width="7" height="5" rx="2"/></svg>',
    reports: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 20h18M6 16l4-5 4 3 5-7"/></svg>',
    log: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>',
    trades: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="14" rx="2"/><path d="M3 14l5-4 4 3 4-3 5 4"/></svg>',
    guard: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/></svg>',
    settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.6 1.6 0 00-1.8-.3 1.6 1.6 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.6 1.6 0 00-1-1.5 1.6 1.6 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.6 1.6 0 00.3-1.8 1.6 1.6 0 00-1.5-1H3a2 2 0 110-4h.1a1.6 1.6 0 001.5-1 1.6 1.6 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.6 1.6 0 001.8.3H9a1.6 1.6 0 001-1.5V3a2 2 0 114 0v.1a1.6 1.6 0 001 1.5 1.6 1.6 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.6 1.6 0 00-.3 1.8V9a1.6 1.6 0 001.5 1H21a2 2 0 110 4h-.1a1.6 1.6 0 00-1.5 1z"/></svg>'
  };
  const VIEWS = [
    ['dashboard', 'Dashboard', 'dash'], ['reports', 'Reports', 'reports'], ['log', 'Log trade', 'log'],
    ['trades', 'Trades', 'trades'], ['guard', 'Prop guard', 'guard'], ['settings', 'Settings', 'settings']
  ];

  const ui = {
    view: 'dashboard', cal: null, logTab: 'trade', editId: null, noTradeMode: false,
    shots: [], cover: 0, filters: {}, range: 30, group: 'weekday', csv: null, settingsTab: 'profile'
  };

  function toast(msg) {
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 2600);
  }
  const acc = () => db.activeAccount;
  const accObj = () => db.accounts.find(a => a.id === acc());

  /* ================= GATE ================= */
  function showGate() {
    $('#app').classList.add('hidden'); $('#gate').classList.remove('hidden');
    if (db.profile) {
      $('#gateTitle').textContent = 'Welcome back';
      $('#gateCopy').textContent = 'Your journal is saved in this browser.';
      $('#gateName').value = db.profile.name;
      $('#gateNew').classList.add('hidden');
    }
    gateCanvas();
  }
  $('#gateForm').addEventListener('submit', e => {
    e.preventDefault();
    const name = $('#gateName').value.trim() || 'Trader';
    if (!db.profile) {
      db.profile = { name, tz: Intl.DateTimeFormat().resolvedOptions().timeZone };
      const a = { id: TM.uid(), name: $('#gateAcct').value.trim() || 'Main account', start: +$('#gateBal').value || 0 };
      db.accounts.push(a); db.activeAccount = a.id;
    } else db.profile.name = name;
    db.session = true; TM.save(); boot();
  });
  function gateCanvas() {
    const c = $('#gateCanvas'), x = c.getContext('2d');
    const w = c.width = c.offsetWidth * devicePixelRatio, h = c.height = c.offsetHeight * devicePixelRatio;
    let p = h * 0.55; x.clearRect(0, 0, w, h);
    const n = 70, bw = w / n;
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) {
      const o = p, cl = p + (rnd() - 0.52) * h * 0.06;
      const hi = Math.min(o, cl) - rnd() * h * 0.02, lo = Math.max(o, cl) + rnd() * h * 0.02;
      const up = cl < o; x.strokeStyle = x.fillStyle = up ? 'rgba(139,108,255,.55)' : 'rgba(120,120,140,.35)';
      x.beginPath(); x.moveTo(i * bw + bw / 2, hi); x.lineTo(i * bw + bw / 2, lo); x.stroke();
      x.fillRect(i * bw + bw * 0.2, Math.min(o, cl), bw * 0.6, Math.max(Math.abs(cl - o), 1));
      p = Math.max(h * 0.25, Math.min(h * 0.85, cl));
    }
  }

  /* ================= SHELL ================= */
  let imagesReady = false;
  async function boot() {
    if (!imagesReady) {
      try { await TM.loadImages(); await TM.deleteImages(TM.orphanImages()); }
      catch (e) { console.warn('Image store unavailable', e); }
      imagesReady = true;
    }
    if (!db.profile || !db.session) return showGate();
    if (!db.accounts.length) { const a = { id: TM.uid(), name: 'Main account', start: 50000 }; db.accounts.push(a); db.activeAccount = a.id; TM.save(); }
    if (!accObj()) db.activeAccount = db.accounts[0].id;
    $('#gate').classList.add('hidden'); $('#app').classList.remove('hidden');
    const navHtml = VIEWS.map(([k, l, i]) => `<button class="nav-btn" data-view="${k}">${ICON[i]}<span>${l}</span></button>`).join('');
    $('#nav').innerHTML = navHtml;
    $('#mobileNav').innerHTML = navHtml;
    $$('[data-view]').forEach(b => b.onclick = () => go(b.dataset.view));
    render();
  }
  // Navigating always starts a fresh form; edits enter the log view through openTrade, not go().
  function go(v) {
    ui.view = v; ui.editId = null; ui._loaded = false; ui.shots = []; ui.cover = 0; ui.noTradeMode = false;
    if (v === 'log') ui.logTab = 'trade';
    window.scrollTo(0, 0); render();
  }

  function renderShell() {
    $$('[data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === ui.view));
    const v = VIEWS.find(x => x[0] === ui.view);
    $('#topTitle').textContent = ui.view === 'log' && ui.editId ? 'Edit trade' : v[1];
    const a = accObj();
    $('#topSub').textContent = `${a.name} · balance ${money(TM.balance(a.id))}`;
    $('#acctSwitch').innerHTML = db.accounts.map(x => `<option value="${x.id}" ${x.id === acc() ? 'selected' : ''}>${esc(x.name)} — ${money(TM.balance(x.id), 0)}</option>`).join('');
    $('#acctSwitch').onchange = e => { db.activeAccount = e.target.value; TM.save(); render(); };
    $('#whoName').textContent = db.profile.name;
    $('#whoAvatar').textContent = db.profile.name[0].toUpperCase();
    $('#whoAcct').textContent = a.name;
    const g = TM.guardStatus(acc());
    $('#guardDot').className = 'dot ' + (g.state === 'off' ? '' : g.state);
    $('#guardText').textContent = g.state === 'off' ? 'Guard off' : g.state === 'bad' ? 'Rule breached' : g.state === 'warn' ? g.warn[0] : isFinite(g.roomDD) ? `${money(g.roomDD, 0)} to floor` : 'Guard on';
    $('#guardPill').onclick = () => go('guard');
  }

  function render() {
    renderShell();
    const view = $('#view');
    ({ dashboard, reports, log: logView, trades, guard, settings })[ui.view](view);
  }

  /* ================= DASHBOARD ================= */
  function dashboard(view) {
    const list = TM.accountTrades(acc());
    const s = TM.stats(list);
    const bal = TM.balance(acc()), a = accObj();
    const ret = a.start ? (bal - a.start) / a.start : 0;
    const shots = list.filter(t => t.shots && t.shots.length).slice(-10).reverse();
    const hr = new Date().getHours();
    const greet = hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
    view.innerHTML = `
    <div class="grid g-hero">
      <div class="card hero">
        <div class="kicker">${greet}</div>
        <h2>${esc(db.profile.name)}, here is your book.</h2>
        <div class="muted" style="font-size:12px">Current balance · ${esc(a.name)}</div>
        <div class="big">${money(bal)} <span class="${cls(ret)}" style="font-size:16px">${ret >= 0 ? '+' : ''}${pct(ret)}</span></div>
        <div class="hero-row">
          <div class="stat"><div class="v ${cls(s.net)}">${money(s.net)}</div><div class="l">Net P&L</div></div>
          <div class="stat"><div class="v">${pct(s.winRate)}</div><div class="l">Win rate</div></div>
          <div class="stat"><div class="v">${fmtPf(s.pf)}</div><div class="l">Profit factor</div></div>
          <div class="stat"><div class="v">${s.n}</div><div class="l">Total trades</div></div>
        </div>
      </div>
      <div class="card">
        <div class="card-head"><div><h3>Recent trade replay</h3><small>Latest screenshots from your journal</small></div><button class="btn sm" data-go="trades">View all</button></div>
        ${shots.length ? `<div class="replay">${shots.map(t => `<div class="shot" data-trade="${t.id}"><img src="${src(t.shots[t.cover || 0])}" alt=""><span class="tag ${cls(t.pnl)}">${esc(t.symbol)} ${money(t.pnl, 0)}</span></div>`).join('')}</div>`
        : `<div class="empty">Attach chart screenshots when you log a trade and they show up here.</div>`}
      </div>
    </div>

    <div class="grid g-tiles" style="margin-top:16px">
      <div class="card tile"><div class="l">Net P&L</div><div class="v ${cls(s.net)}">${money(s.net)}</div><div class="s">${s.n} trades</div></div>
      <div class="card tile">${Charts.ring(s.winRate, '#2ed47a')}<div class="l">Trade win %</div><div class="v">${pct(s.winRate)}</div><div class="s">${s.wins}W · ${s.losses}L · ${s.be}BE</div></div>
      <div class="card tile"><div class="l">Avg win / loss</div><div class="v">${s.avgLoss ? (s.avgWin / s.avgLoss).toFixed(2) : '—'}</div>
        <div class="bar2"><i style="width:${share(s.avgWin, s.avgLoss)}%;background:var(--profit)"></i><i style="flex:1;background:var(--loss)"></i></div>
        <div class="s"><span class="pos">${money(s.avgWin, 0)}</span> / <span class="neg">-${money(s.avgLoss, 0).replace('$', '$')}</span></div></div>
      <div class="card tile"><div class="l">Avg win R:R</div><div class="v">${s.avgWinR == null ? '—' : s.avgWinR.toFixed(2) + 'R'}</div><div class="s">from realized R:R</div></div>
      <div class="card tile">${Charts.ring(Math.min((isFinite(s.pf) ? s.pf : 3) / 3, 1), '#8b6cff')}<div class="l">Profit factor</div><div class="v">${fmtPf(s.pf)}</div><div class="s">gross ${money(s.gw, 0)} / ${money(s.gl, 0)}</div></div>
      <div class="card tile">${Charts.ring(s.dayWinRate, '#5b9cf0')}<div class="l">Day win %</div><div class="v">${pct(s.dayWinRate)}</div><div class="s">${s.days} trading days</div></div>
    </div>

    <div class="grid g-main" style="margin-top:16px">
      <div class="card" id="calCard"></div>
      <div class="grid" style="align-content:start">
        <div class="card"><div class="card-head"><div><h3>Score</h3><small>Win rate, PF, drawdown, consistency, win/loss</small></div></div>
          <div class="score"><div class="num" style="color:${TM.score(s) >= 60 ? 'var(--profit)' : TM.score(s) >= 40 ? '#f5b942' : 'var(--muted)'}">${TM.score(s)}</div>
          <div class="muted" style="font-size:12.5px">Out of 100. Max drawdown ${money(s.maxDD, 0)}. Needs a meaningful sample before it says much.</div></div></div>
        <div class="card"><div class="card-head"><h3>Notes</h3><small id="notesSaved"></small></div>
          <textarea id="notes" placeholder="Rules, reminders, what to fix this week...">${esc(db.notes)}</textarea></div>
      </div>
    </div>

    <div class="grid g-2" style="margin-top:16px">
      <div class="card"><div class="card-head"><div><h3>Daily cumulative P&L</h3><small>Day-by-day flow</small></div></div><div id="cumChart"></div></div>
      <div class="card"><div class="card-head"><div><h3>Trade duration</h3><small>Time in trade vs result</small></div></div><div id="durChart"></div></div>
      <div class="card"><div class="card-head"><div><h3>Best time to trade</h3><small>Win % by entry hour</small></div></div><div id="hourBars"></div></div>
      <div class="card"><div class="card-head"><div><h3>Symbol edge</h3><small>Win %, P&L and count</small></div></div><div id="symTable"></div></div>
      <div class="card span-2"><div class="card-head"><div><h3>Edge insights</h3><small>Plain reads from your own trades</small></div></div><div id="insights"></div></div>
    </div>`;

    $$('[data-go]', view).forEach(b => b.onclick = () => go(b.dataset.go));
    $$('[data-trade]', view).forEach(b => b.onclick = () => openTrade(b.dataset.trade));
    let nt; $('#notes').oninput = e => { db.notes = e.target.value; clearTimeout(nt); nt = setTimeout(() => { TM.save(); $('#notesSaved').textContent = 'Saved'; }, 400); };
    calendar($('#calCard'), list);
    const days = Object.keys(s.byDay).sort(); let c = 0;
    Charts.line($('#cumChart'), days.map(d => ({ x: d.slice(5), y: (c += s.byDay[d]) })), { h: 200 });
    Charts.scatter($('#durChart'), list.filter(t => t.duration > 0).map(t => ({ x: t.duration, y: t.pnl, label: t.symbol })));
    groupBars($('#hourBars'), list, t => t.time ? t.time.slice(0, 2) + ':00' : null);
    symTable($('#symTable'), list);
    insights($('#insights'), list, s);
  }
  const fmtPf = pf => isFinite(pf) ? pf.toFixed(2) : '∞';
  const share = (a, b) => a + b ? a / (a + b) * 100 : 50;

  function calendar(host, list) {
    const base = ui.cal || (() => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() }; })();
    ui.cal = base;
    const s = TM.stats(list);
    const ntd = new Set(db.noTrade.filter(n => n.account === acc()).map(n => n.date));
    const first = new Date(base.y, base.m, 1), start = new Date(first); start.setDate(1 - first.getDay());
    const counts = {}; list.forEach(t => counts[t.date] = (counts[t.date] || 0) + 1);
    const monthKey = `${base.y}-${String(base.m + 1).padStart(2, '0')}`;
    const monthPnl = list.filter(t => t.date.startsWith(monthKey)).reduce((a, t) => a + t.pnl, 0);
    const { cur, best } = streaks(s.byDay);
    let cells = DOW.map(d => `<div class="cal-dow">${d}</div>`).join('') + '<div class="cal-dow">Week</div>';
    const d = new Date(start);
    for (let w = 0; w < 6; w++) {
      let wk = 0, wn = 0;
      for (let i = 0; i < 7; i++) {
        const k = iso(d), p = s.byDay[k], n = counts[k] || 0;
        if (p != null) { wk += p; wn += n; }
        const kind = p != null ? (p > 0 ? 'win' : p < 0 ? 'loss' : '') : ntd.has(k) ? 'notrade' : '';
        cells += `<div class="cal-day ${kind} ${d.getMonth() !== base.m ? 'out' : ''} ${k === today() ? 'today' : ''}">
          <span class="d">${d.getDate()}</span>${p != null ? `<span class="p ${cls(p)}">${money(p, 0)}</span><span class="n">${n} trade${n > 1 ? 's' : ''}</span>` : ntd.has(k) ? '<span class="n">No trade</span>' : ''}</div>`;
        d.setDate(d.getDate() + 1);
      }
      cells += `<div class="cal-week"><span class="muted">W${w + 1}</span><b class="mono ${cls(wk)}">${wn ? money(wk, 0) : '—'}</b></div>`;
      if (d.getMonth() !== base.m && w >= 3) break;
    }
    host.innerHTML = `
      <div class="cal-head">
        <button class="btn sm" id="calPrev">‹</button><h3>${MON[base.m]} ${base.y}</h3><button class="btn sm" id="calNext">›</button>
        <button class="btn sm" id="calToday">Today</button>
        <div style="flex:1"></div>
        <div class="streaks"><span class="streak">Current streak <b>${cur}</b> days</span><span class="streak">Best <b>${best}</b> days</span></div>
      </div>
      <div class="muted" style="margin-bottom:10px;font-size:12.5px">Month P&L: <b class="mono ${cls(monthPnl)}">${money(monthPnl)}</b></div>
      <div class="cal-grid">${cells}</div>`;
    $('#calPrev').onclick = () => { base.m--; if (base.m < 0) { base.m = 11; base.y--; } calendar(host, list); };
    $('#calNext').onclick = () => { base.m++; if (base.m > 11) { base.m = 0; base.y++; } calendar(host, list); };
    $('#calToday').onclick = () => { ui.cal = null; calendar(host, list); };
  }
  const iso = d => TM.localISO(d);
  function streaks(byDay) {
    const days = Object.keys(byDay).sort(); let cur = 0, best = 0;
    days.forEach(k => { if (byDay[k] > 0) { cur++; best = Math.max(best, cur); } else cur = 0; });
    return { cur, best };
  }

  function groupBars(host, list, keyFn) {
    const g = {};
    list.forEach(t => { const k = keyFn(t); if (!k) return; (g[k] = g[k] || []).push(t); });
    const keys = Object.keys(g).sort();
    if (!keys.length) { host.innerHTML = '<div class="empty">Log entry times to see your best hours.</div>'; return; }
    host.innerHTML = keys.map(k => {
      const s = TM.stats(g[k]);
      return `<div class="hbar"><span class="mono">${k}</span><div class="track"><div class="fill" style="width:${s.winRate * 100}%;background:${s.net >= 0 ? 'var(--profit)' : 'var(--loss)'}"></div></div><span class="mono ${cls(s.net)}" style="text-align:right">${pct(s.winRate)}</span></div>`;
    }).join('');
  }
  function symTable(host, list) {
    const g = {}; list.forEach(t => (g[t.symbol] = g[t.symbol] || []).push(t));
    const rows = Object.entries(g).map(([k, v]) => [k, TM.stats(v)]).sort((a, b) => b[1].net - a[1].net);
    host.innerHTML = rows.length ? `<table class="t"><tr><th>Symbol</th><th>Win %</th><th>Net</th><th>Trades</th></tr>${rows.map(([k, s]) => `<tr><td>${esc(k)}</td><td>${pct(s.winRate)}</td><td class="${cls(s.net)}">${money(s.net)}</td><td>${s.n}</td></tr>`).join('')}</table>` : '<div class="empty">No trades yet.</div>';
  }
  function insights(host, list, s) {
    if (list.length < 3) { host.innerHTML = '<div class="empty">Log at least 3 trades to get insights.</div>'; return; }
    const out = [];
    const by = (fn) => { const g = {}; list.forEach(t => { const k = fn(t); if (k) (g[k] = g[k] || []).push(t); }); return Object.entries(g).map(([k, v]) => [k, TM.stats(v)]).filter(x => x[1].n >= 2); };
    const best = (arr) => arr.sort((a, b) => b[1].net - a[1].net)[0], worst = (arr) => arr.sort((a, b) => a[1].net - b[1].net)[0];
    const ses = by(t => t.session); if (ses.length > 1) { const b = best(ses), w = worst(ses); out.push(`Best session: <b>${esc(b[0])}</b> (${money(b[1].net)}). Weakest: <b>${esc(w[0])}</b> (${money(w[1].net)}).`); }
    const plan = by(t => t.followedPlan === 'yes' ? 'Plan followed' : t.followedPlan === 'no' ? 'Rule break' : null);
    if (plan.length === 2) { const y = plan.find(p => p[0] === 'Plan followed'), n = plan.find(p => p[0] === 'Rule break'); out.push(`Plan followed: ${money(y[1].net)} over ${y[1].n} trades. Rule breaks: <span class="${cls(n[1].net)}">${money(n[1].net)}</span> over ${n[1].n}.`); }
    const dir = by(t => t.dir); if (dir.length === 2) { const b = best(dir); out.push(`<b>${b[0] === 'long' ? 'Longs' : 'Shorts'}</b> pay more: ${money(b[1].net)} at ${pct(b[1].winRate)} win rate.`); }
    const wd = by(t => DOW[new Date(t.date + 'T12:00').getDay()]); if (wd.length > 1) { const w = worst(wd); if (w[1].net < 0) out.push(`<b>${w[0]}</b> is your worst weekday: ${money(w[1].net)}.`); }
    if (s.avgLoss && s.avgWin < s.avgLoss) out.push(`Average loss (${money(s.avgLoss)}) is bigger than average win (${money(s.avgWin)}). Win rate must stay above ${pct(s.avgLoss / (s.avgWin + s.avgLoss))} to break even.`);
    const gr = by(t => t.grade); if (gr.length > 1) { const b = best(gr); out.push(`Grade <b>${esc(b[0])}</b> trades made the most: ${money(b[1].net)}.`); }
    host.innerHTML = out.length ? `<ul style="margin:0;padding-left:18px;line-height:1.9">${out.map(x => `<li>${x}</li>`).join('')}</ul>` : '<div class="empty">Not enough variety in the data yet.</div>';
  }

  /* ================= REPORTS ================= */
  function reports(view) {
    const list = TM.accountTrades(acc(), ui.range);
    const s = TM.stats(list);
    view.innerHTML = `
      <div class="toolbar"><div class="seg" id="rangeSeg">${[[30, '30 days'], [90, '90 days'], [0, 'All']].map(([v, l]) => `<button data-v="${v}" class="${ui.range === v ? 'on' : ''}">${l}</button>`).join('')}</div></div>
      <div class="grid g-tiles" style="grid-template-columns:repeat(4,1fr)">
        <div class="card tile"><div class="l">Net P&L</div><div class="v ${cls(s.net)}">${money(s.net)}</div></div>
        <div class="card tile"><div class="l">Win rate</div><div class="v">${pct(s.winRate)}</div></div>
        <div class="card tile"><div class="l">Profit factor</div><div class="v">${fmtPf(s.pf)}</div></div>
        <div class="card tile"><div class="l">Trades</div><div class="v">${s.n}</div></div>
      </div>
      <div class="card" style="margin-top:16px"><div class="card-head"><div><h3>Equity curve</h3><small>Balance after each trade (hover a point)</small></div></div><div id="eq"></div></div>
      <div class="card" style="margin-top:16px"><div class="card-head"><div><h3>Daily P&L</h3><small>One bar per trading day</small></div></div><div id="dbars"></div></div>
      <div class="card" style="margin-top:16px"><div class="card-head"><h3>Performance breakdown</h3>
        <div class="seg" id="grpSeg">${[['weekday', 'Weekday'], ['month', 'Month'], ['hour', 'Entry time'], ['duration', 'Duration'], ['session', 'Session'], ['setup', 'Grade']].map(([v, l]) => `<button data-v="${v}" class="${ui.group === v ? 'on' : ''}">${l}</button>`).join('')}</div></div>
        <div id="brk"></div></div>`;
    $$('#rangeSeg button').forEach(b => b.onclick = () => { ui.range = +b.dataset.v; render(); });
    $$('#grpSeg button').forEach(b => b.onclick = () => { ui.group = b.dataset.v; render(); });
    const a = accObj(); let bal = +a.start;
    if (ui.range) bal = TM.balance(acc()) - s.net;
    const base = bal;
    Charts.line($('#eq'), list.map(t => ({ x: t.date.slice(5), y: (bal += t.pnl), note: `${t.symbol} ${money(t.pnl)}` })), { color: '#8b6cff', h: 260, base });
    Charts.bars($('#dbars'), Object.keys(s.byDay).sort().map(d => ({ x: d.slice(5), y: s.byDay[d] })));
    const keyFn = {
      weekday: t => DOW[new Date(t.date + 'T12:00').getDay()],
      month: t => t.date.slice(0, 7),
      hour: t => t.time ? t.time.slice(0, 2) + ':00' : null,
      duration: t => !t.duration ? null : t.duration < 5 ? '< 5 min' : t.duration < 30 ? '5–30 min' : t.duration < 120 ? '30–120 min' : '2 h +',
      session: t => t.session || null,
      setup: t => t.grade || null
    }[ui.group];
    const order = { weekday: DOW };
    const g = {}; list.forEach(t => { const k = keyFn(t); if (k) (g[k] = g[k] || []).push(t); });
    let keys = Object.keys(g); keys.sort((x, y) => order[ui.group] ? order[ui.group].indexOf(x) - order[ui.group].indexOf(y) : x.localeCompare(y));
    $('#brk').innerHTML = keys.length ? `<table class="t"><tr><th>Group</th><th>Win rate</th><th>Net P&L</th><th>Trades</th><th>Avg win</th><th>Avg loss</th></tr>${keys.map(k => { const x = TM.stats(g[k]); return `<tr><td>${esc(k)}</td><td>${pct(x.winRate)}</td><td class="${cls(x.net)}">${money(x.net)}</td><td>${x.n}</td><td class="pos">${money(x.avgWin)}</td><td class="neg">${x.avgLoss ? '-' + money(x.avgLoss) : '$0.00'}</td></tr>`; }).join('')}</table>` : '<div class="empty">No data for this grouping.</div>';
  }

  /* ================= LOG TRADE ================= */
  function logView(view) {
    view.innerHTML = `<div class="seg subtabs" id="logTabs">${[['trade', 'Trade'], ['calc', 'Position sizer'], ['csv', 'CSV import / export']].map(([v, l]) => `<button data-v="${v}" class="${ui.logTab === v ? 'on' : ''}">${l}</button>`).join('')}</div><div id="logBody"></div>`;
    $$('#logTabs button').forEach(b => b.onclick = () => { ui.logTab = b.dataset.v; render(); });
    ({ trade: tradeForm, calc: sizer, csv: csvView })[ui.logTab]($('#logBody'));
  }

  function symbolOptions(sel) {
    let h = '<option value="">Choose a symbol</option>';
    for (const [grp, arr] of Object.entries(TM.SYMBOLS)) h += `<optgroup label="${grp}">${arr.map(([s, n]) => `<option value="${s}" ${s === sel ? 'selected' : ''}>${s} — ${n}</option>`).join('')}</optgroup>`;
    const custom = sel && !TM.SPEC[sel];
    return h + `<option value="__other" ${custom ? 'selected' : ''}>Other symbol…</option>`;
  }

  function tradeForm(host) {
    const ed = ui.editId ? db.trades.find(t => t.id === ui.editId) : null;
    if (ed && !ui._loaded) { ui.shots = [...(ed.shots || [])]; ui.cover = ed.cover || 0; ui._loaded = true; }
    const t = ed || { date: today(), dir: 'long', assetClass: 'Futures', tradeType: 'Day trade', pnlMode: 'auto', session: '', followedPlan: '', grade: '' };
    if (ui.noTradeMode) return noTradeForm(host);
    host.innerHTML = `
    <div class="grid g-main">
      <form class="card" id="tf" autocomplete="off">
        <div class="card-head"><div><div class="kicker">${ed ? 'Edit entry' : 'Journal entry'}</div><h3 style="font-size:20px;margin-top:6px">${ed ? 'Edit trade' : 'Log a trade'}</h3><small>Fill the three required steps, review, then save.</small></div>
          ${ed ? '' : '<button type="button" class="btn sm" id="ntBtn">No-trade day</button>'}</div>
        <div class="progress"><span class="mono muted" id="readyTxt">0 of 3 ready</span><div class="track"><div class="fill" id="readyBar"></div></div></div>
        <div class="steps">
          <div class="step" data-step="1"><div class="num">1</div><div>
            <div class="step-title">Trade details <span class="badge">Required</span><small>What you traded and when.</small></div>
            <div class="row">
              <label class="field"><span>Symbol</span><select name="symSel">${symbolOptions(t.symbol)}</select></label>
              <label class="field ${t.symbol && !TM.SPEC[t.symbol] ? '' : 'hidden'}" id="symOtherWrap"><span>Custom symbol</span><input type="text" name="symOther" value="${t.symbol && !TM.SPEC[t.symbol] ? esc(t.symbol) : ''}" maxlength="20"></label>
              <label class="field"><span>Date</span><input type="date" name="date" value="${t.date}" required></label>
              <label class="field"><span>Asset class</span><select name="assetClass">${['Futures', 'Forex', 'Stocks / ETFs', 'Crypto', 'Options', 'CFD', 'Other'].map(x => `<option ${x === t.assetClass ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
              <label class="field"><span>Trade type</span><select name="tradeType">${['Scalp', 'Day trade', 'Swing trade', 'Position trade'].map(x => `<option ${x === t.tradeType ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
            </div>
            <span class="field-label">Direction</span>
            <div class="seg long-short" id="dirSeg"><button type="button" data-v="long" class="${t.dir === 'long' ? 'on' : ''}">↑ Long</button><button type="button" data-v="short" class="${t.dir === 'short' ? 'on' : ''}">↓ Short</button></div>
          </div></div>

          <div class="step" data-step="2"><div class="num">2</div><div>
            <div class="step-title">Context <span class="badge">Required</span><small>Session and your own plan verdict.</small></div>
            <div class="row">
              <label class="field"><span>Entry time</span><input type="time" name="time" value="${t.time || ''}"></label>
              <label class="field"><span>Exit time <span class="opt">optional</span></span><input type="time" name="exitTime" value="${t.exitTime || ''}"></label>
              <label class="field"><span>Bias <span class="opt">optional</span></span><select name="bias">${['', 'Long', 'Short', 'Neutral', 'Long then flipped short', 'Short then flipped long'].map(x => `<option value="${x}" ${x === (t.bias || '') ? 'selected' : ''}>${x || 'Not set'}</option>`).join('')}</select></label>
            </div>
            <span class="field-label">Session</span>
            <div class="chips" id="sesChips">${['Asia', 'London', 'NY AM', 'NY PM', 'No session'].map(x => `<button type="button" class="chip ${t.session === x ? 'on' : ''}" data-v="${x}">${x}</button>`).join('')}</div>
            <div style="height:12px"></div>
            <span class="field-label">Followed my plan</span>
            <div class="chips" id="planChips">${[['yes', 'Yes'], ['no', 'No']].map(([v, l]) => `<button type="button" class="chip ${t.followedPlan === v ? 'on' : ''}" data-v="${v}">${l}</button>`).join('')}</div>
          </div></div>

          <div class="step" data-step="3"><div class="num">3</div><div>
            <div class="step-title">Execution & P&L <span class="badge">Required</span><small>Prices and size, or the broker's net result.</small></div>
            <div class="seg" id="pnlSeg" style="margin-top:12px"><button type="button" data-v="auto" class="${t.pnlMode !== 'manual' ? 'on' : ''}">Calculate from prices</button><button type="button" data-v="manual" class="${t.pnlMode === 'manual' ? 'on' : ''}">Enter net P&L</button></div>
            <div class="row" id="autoRow">
              <label class="field"><span>Entry price</span><input type="number" step="any" name="entry" value="${t.entry ?? ''}"></label>
              <label class="field"><span>Exit price</span><input type="number" step="any" name="exit" value="${t.exit ?? ''}"></label>
              <label class="field"><span>Size / qty</span><input type="number" step="any" name="qty" value="${t.qty ?? ''}"></label>
              <label class="field"><span>$ per point <span class="opt" id="pvHint"></span></span><input type="number" step="any" name="pv" value="${t.pv ?? ''}"></label>
              <label class="field"><span>Commission <span class="opt">optional</span></span><input type="number" step="any" name="commission" value="${t.commission ?? ''}"></label>
              <label class="field"><span>Other fees <span class="opt">optional</span></span><input type="number" step="any" name="fees" value="${t.fees ?? ''}"></label>
            </div>
            <div class="row hidden" id="manRow"><label class="field"><span>Net P&L ($)</span><input type="number" step="any" name="manualPnl" value="${t.manualPnl ?? ''}"></label></div>
            <div class="row">
              <label class="field"><span>Planned R:R <span class="opt">optional</span></span><input type="number" step="any" name="plannedRR" value="${t.plannedRR ?? ''}"></label>
              <label class="field"><span>Realized R:R <span class="opt">optional</span></span><input type="number" step="any" name="rr" value="${t.rr ?? ''}"></label>
            </div>
            <div class="calc-pnl"><span class="muted">Net P&L</span><b id="pnlOut">$0.00</b></div>
          </div></div>

          <div class="step" data-step="4"><div class="num">4</div><div>
            <div class="step-title">Review <span class="badge">Optional</span><small>Grade the execution and leave a note.</small></div>
            <div class="chips grades" id="gradeChips" style="margin-top:12px">${['A+', 'A', 'B', 'C', 'F'].map(x => `<button type="button" class="chip ${t.grade === x ? 'on' : ''}" data-v="${x}">${x}</button>`).join('')}</div>
            <label class="field" style="margin-top:14px"><span>Notes</span><textarea name="notes" placeholder="Why you took it, what you saw, what to repeat or fix.">${esc(t.notes || '')}</textarea></label>
          </div></div>
        </div>
        <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:8px">
          <button type="button" class="btn" id="cancelBtn">Cancel</button>
          <button type="submit" class="btn primary">${ed ? 'Save changes' : 'Save trade'}</button>
        </div>
      </form>
      <div class="card" style="align-self:start">
        <div class="card-head"><div><h3>Screenshots</h3><small>Up to 8 · click one to make it the cover</small></div><span class="mono muted" id="shotCount"></span></div>
        <label class="dropzone" id="dz"><input type="file" accept="image/*" multiple hidden id="fileIn"><b>Drop screenshots</b><br><small>or click to choose · paste with Ctrl+V</small></label>
        <div class="thumbs" id="thumbs"></div>
      </div>
    </div>`;

    const f = $('#tf');
    const state = { dir: t.dir, session: t.session, followedPlan: t.followedPlan, grade: t.grade, pnlMode: t.pnlMode || 'auto' };
    const bindChips = (sel, key, toggle) => $$(sel + ' [data-v]').forEach(b => b.onclick = () => {
      state[key] = toggle && state[key] === b.dataset.v ? '' : b.dataset.v;
      $$(sel + ' [data-v]').forEach(x => x.classList.toggle('on', x.dataset.v === state[key])); update();
    });
    bindChips('#dirSeg', 'dir'); bindChips('#sesChips', 'session'); bindChips('#planChips', 'followedPlan'); bindChips('#gradeChips', 'grade', true); bindChips('#pnlSeg', 'pnlMode');
    const symVal = () => f.symSel.value === '__other' ? f.symOther.value.trim().toUpperCase() : f.symSel.value;
    f.symSel.onchange = () => {
      $('#symOtherWrap').classList.toggle('hidden', f.symSel.value !== '__other');
      const sp = TM.SPEC[f.symSel.value];
      if (sp) { f.pv.value = sp.pv; const grp = Object.entries(TM.SYMBOLS).find(([, a]) => a.some(x => x[0] === f.symSel.value))[0]; f.assetClass.value = grp.startsWith('Forex') ? 'Forex' : grp.startsWith('Stocks') ? (/USD$/.test(f.symSel.value) ? 'Crypto' : 'Stocks / ETFs') : 'Futures'; }
      update();
    };
    if (!t.pv && TM.SPEC[t.symbol]) f.pv.value = TM.SPEC[t.symbol].pv;
    f.oninput = update;
    $('#cancelBtn').onclick = () => { ui.editId = null; ui._loaded = false; ui.shots = []; go(ed ? 'trades' : 'dashboard'); };
    if ($('#ntBtn')) $('#ntBtn').onclick = () => { ui.noTradeMode = true; render(); };

    function collect() {
      const o = {
        symbol: symVal(), date: f.date.value, assetClass: f.assetClass.value, tradeType: f.tradeType.value, dir: state.dir,
        time: f.time.value, exitTime: f.exitTime.value, bias: f.bias.value, session: state.session, followedPlan: state.followedPlan,
        pnlMode: state.pnlMode, entry: f.entry.value, exit: f.exit.value, qty: f.qty.value, pv: f.pv.value,
        commission: f.commission.value, fees: f.fees.value, manualPnl: f.manualPnl.value, plannedRR: f.plannedRR.value, rr: f.rr.value,
        grade: state.grade, notes: f.notes.value
      };
      o.pnl = TM.pnlOf(o);
      o.duration = durationMin(o.time, o.exitTime);
      return o;
    }
    function ready(o) {
      const s1 = !!(o.symbol && o.date && o.dir);
      const s2 = !!(o.time && o.session && o.followedPlan);
      const s3 = o.pnlMode === 'manual' ? o.manualPnl !== '' : !!(o.entry !== '' && o.exit !== '' && +o.qty);
      return [s1, s2, s3];
    }
    function update() {
      const o = collect(), r = ready(o);
      $('#autoRow').classList.toggle('hidden', o.pnlMode === 'manual');
      $('#manRow').classList.toggle('hidden', o.pnlMode !== 'manual');
      $('#pnlOut').textContent = money(o.pnl); $('#pnlOut').className = cls(o.pnl);
      const sp = TM.SPEC[o.symbol]; $('#pvHint').textContent = sp ? `auto ${sp.pv}` : '';
      r.forEach((ok, i) => $(`[data-step="${i + 1}"]`).classList.toggle('done', ok));
      const n = r.filter(Boolean).length; $('#readyTxt').textContent = `${n} of 3 ready`; $('#readyBar').style.width = n / 3 * 100 + '%';
    }
    update();

    f.onsubmit = e => {
      e.preventDefault();
      const o = collect(), r = ready(o);
      if (!r.every(Boolean)) { toast(['Step 1: symbol, date and direction', 'Step 2: entry time, session and plan answer', 'Step 3: prices and size, or net P&L'][r.indexOf(false)] + ' still missing.'); return; }
      o.shots = [...ui.shots]; o.cover = Math.min(ui.cover, Math.max(ui.shots.length - 1, 0));
      const before = ed ? { ...ed } : null;
      if (ed) Object.assign(ed, o);
      else db.trades.push(Object.assign({ id: TM.uid(), account: acc(), created: Date.now() }, o));
      if (!TM.save()) { // roll back so a retry can't duplicate the trade
        if (ed) { Object.keys(ed).forEach(k => delete ed[k]); Object.assign(ed, before); } else db.trades.pop();
        return;
      }
      if (before) TM.deleteImages((before.shots || []).filter(id => !o.shots.includes(id))).catch(() => {});
      toast(ed ? 'Trade updated' : `Trade saved · ${money(o.pnl)}`);
      ui.editId = null; ui._loaded = false; ui.shots = []; ui.cover = 0;
      go('trades');
    };
    shotsUI(8);
  }

  function durationMin(a, b) {
    if (!a || !b) return 0;
    const [h1, m1] = a.split(':').map(Number), [h2, m2] = b.split(':').map(Number);
    let d = (h2 * 60 + m2) - (h1 * 60 + m1); if (d < 0) d += 1440; return d;
  }

  function shotsUI(max) {
    const draw = () => {
      $('#shotCount').textContent = `${ui.shots.length} / ${max}`;
      $('#thumbs').innerHTML = ui.shots.map((s, i) => `<div class="th ${i === ui.cover ? 'cover' : ''}" data-i="${i}"><img src="${src(s)}" alt=""><button type="button" data-del="${i}">×</button></div>`).join('');
      $$('#thumbs [data-i]').forEach(d => d.onclick = e => { if (e.target.dataset.del != null) { ui.shots.splice(+e.target.dataset.del, 1); if (ui.cover >= ui.shots.length) ui.cover = 0; } else ui.cover = +d.dataset.i; draw(); });
    };
    // Images go to IndexedDB right away; the trade keeps only ids. Unsaved uploads are swept at next boot.
    const add = files => [...files].filter(f => f.type.startsWith('image/')).slice(0, max - ui.shots.length).forEach(f =>
      shrink(f).then(d => TM.putImage(d)).then(id => { if (ui.shots.length < max) { ui.shots.push(id); if ($('#thumbs')) draw(); } })
        .catch(() => toast('Could not store that image')));
    const dz = $('#dz');
    $('#fileIn').onchange = e => add(e.target.files);
    dz.ondragover = e => { e.preventDefault(); dz.classList.add('over'); };
    dz.ondragleave = () => dz.classList.remove('over');
    dz.ondrop = e => { e.preventDefault(); dz.classList.remove('over'); add(e.dataTransfer.files); };
    document.onpaste = e => { if (ui.view === 'log' && e.clipboardData) add(e.clipboardData.files); };
    draw();
  }
  // Downscale screenshots so local storage lasts longer.
  function shrink(file) {
    return new Promise(res => {
      const r = new FileReader();
      r.onload = () => {
        const img = new Image();
        img.onload = () => {
          const k = Math.min(1, 1280 / img.width), c = document.createElement('canvas');
          c.width = img.width * k; c.height = img.height * k;
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          res(c.toDataURL('image/jpeg', 0.72));
        };
        img.src = r.result;
      };
      r.readAsDataURL(file);
    });
  }

  function noTradeForm(host) {
    ui.shots = [];
    host.innerHTML = `<div class="grid g-main"><form class="card" id="ntf">
      <div class="kicker">No-trade day</div><h3 style="font-size:20px;margin:6px 0 4px">Log a day you stayed flat</h3><p class="muted" style="margin-top:0">Sitting out is a decision too. It shows in blue on the calendar.</p>
      <label class="field"><span>Date</span><input type="date" name="date" value="${today()}" required></label>
      <label class="field"><span>Why did you not trade?</span><textarea name="reason" required placeholder="No setup, news day, tired, hit weekly goal..."></textarea></label>
      <div style="display:flex;gap:10px;justify-content:flex-end"><button type="button" class="btn" id="ntCancel">Back to trade</button><button class="btn primary">Save no-trade day</button></div>
    </form><div></div></div>`;
    $('#ntCancel').onclick = () => { ui.noTradeMode = false; render(); };
    $('#ntf').onsubmit = e => {
      e.preventDefault(); const f = e.target;
      db.noTrade = db.noTrade.filter(n => !(n.account === acc() && n.date === f.date.value));
      db.noTrade.push({ id: TM.uid(), account: acc(), date: f.date.value, reason: f.reason.value });
      TM.save(); ui.noTradeMode = false; toast('No-trade day saved'); go('dashboard');
    };
  }

  /* ----- position sizer ----- */
  function sizer(host) {
    const bal = TM.balance(acc());
    host.innerHTML = `<div class="grid g-2">
      <div class="card"><div class="kicker">Position sizer</div><h3 style="font-size:20px;margin:6px 0 14px">Size from risk and stop</h3>
        <div class="row" style="margin-top:0">
          <label class="field"><span>Contract</span><select id="szSym">${['MNQ', 'MES', 'NQ', 'ES', 'MYM', 'M2K', 'MGC', 'GC', 'MCL', 'CL'].map(s => `<option value="${s}">${s} — ${TM.SPEC[s].name}</option>`).join('')}</select></label>
          <label class="field"><span>Account balance ($)</span><input type="number" id="szBal" value="${bal.toFixed(0)}"></label>
        </div>
        <div class="row">
          <label class="field"><span>Risk type</span><select id="szType"><option value="pct">Percent</option><option value="usd">Dollar</option></select></label>
          <label class="field"><span id="szRiskLbl">Risk per trade (%)</span><input type="number" step="any" id="szRisk" value="1"></label>
        </div>
        <div class="row">
          <label class="field"><span>Stop unit</span><select id="szUnit"><option value="pts">Points</option><option value="ticks">Ticks</option></select></label>
          <label class="field"><span>Stop distance</span><input type="number" step="any" id="szStop" value="20"></label>
          <label class="field"><span>Target R:R <span class="opt">optional</span></span><input type="number" step="any" id="szRR" value="2"></label>
        </div>
      </div>
      <div class="card"><div class="card-head"><h3>Result</h3><small id="szSpec"></small></div>
        <div class="kv" id="szOut"></div>
        <p class="muted" style="font-size:12px;margin-top:16px">Planning aid only. Ignores commission, slippage and any prop-firm size caps. Rounds contracts down.</p>
      </div></div>`;
    const calc = () => {
      const s = TM.SPEC[$('#szSym').value], b = +$('#szBal').value, type = $('#szType').value;
      $('#szRiskLbl').textContent = type === 'pct' ? 'Risk per trade (%)' : 'Risk per trade ($)';
      const risk = type === 'pct' ? b * (+$('#szRisk').value || 0) / 100 : +$('#szRisk').value || 0;
      const stopPts = $('#szUnit').value === 'ticks' ? (+$('#szStop').value || 0) * s.tick : +$('#szStop').value || 0;
      const perC = stopPts * s.pv, n = perC ? Math.floor(risk / perC) : 0, rr = +$('#szRR').value;
      $('#szSpec').textContent = `$${s.pv}/pt · tick ${s.tick} = $${(s.pv * s.tick).toFixed(2)}`;
      $('#szOut').innerHTML = `
        <div><span>Contracts</span><b style="font-size:22px">${n}</b></div>
        <div><span>Risk budget</span><b>${money(risk)}</b></div>
        <div><span>Risk / contract</span><b>${money(perC)}</b></div>
        <div><span>Actual risk</span><b class="neg">${money(n * perC)}</b></div>
        <div><span>% of account</span><b>${b ? (n * perC / b * 100).toFixed(2) : '0.00'}%</b></div>
        <div><span>Stop (pts / ticks)</span><b>${+stopPts.toFixed(4)} / ${Math.round(stopPts / s.tick)}</b></div>
        ${rr ? `<div><span>Target distance</span><b>${+(stopPts * rr).toFixed(4)} pts</b></div><div><span>Target P&L</span><b class="pos">${money(n * perC * rr)}</b></div>` : ''}`;
    };
    $$('#szSym,#szBal,#szType,#szRisk,#szUnit,#szStop,#szRR').forEach(e => e.oninput = calc);
    calc();
  }

  /* ----- CSV ----- */
  function csvView(host) {
    const hist = db.imports.filter(i => i.account === acc());
    host.innerHTML = `<div class="grid g-main">
      <div class="card"><div class="kicker">CSV import</div><h3 style="font-size:20px;margin:6px 0 4px">Import a broker export</h3>
        <p class="muted" style="margin-top:0">Columns are matched by header name: date, time, symbol, side, entry, exit, qty, pnl, commission, fees. Check the preview before saving. Duplicate rows are skipped.</p>
        <label class="dropzone" id="csvDz"><input type="file" accept=".csv,text/csv" hidden id="csvIn"><b>Choose a CSV file</b><br><small>or drop it here</small></label>
        <details style="margin-top:12px"><summary class="muted" style="cursor:pointer">Paste CSV text instead</summary><textarea id="csvTxt" style="margin-top:8px" placeholder="date,symbol,side,entry,exit,qty,pnl"></textarea><button class="btn sm" id="csvParse" style="margin-top:8px">Preview</button></details>
        <div id="csvPrev" style="margin-top:16px;overflow:auto"></div>
      </div>
      <div class="grid" style="align-content:start">
        <div class="card"><div class="card-head"><h3>Export</h3></div>
          <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="expCsv">Trades CSV</button><button class="btn" id="expJson">Full backup JSON</button><label class="btn">Restore JSON<input type="file" accept=".json" hidden id="impJson"></label></div></div>
        <div class="card"><div class="card-head"><h3>Import history</h3><small>Undo a batch</small></div>
          ${hist.length ? hist.slice().reverse().map(i => `<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--border)"><span>${new Date(i.at).toLocaleString()} · <b>${i.ids.length}</b> trades</span><button class="btn sm danger" data-undo="${i.id}">Undo</button></div>`).join('') : '<div class="empty">No imports yet.</div>'}
        </div>
      </div></div>`;
    const take = txt => { ui.csv = parseCsv(txt); preview(); };
    $('#csvIn').onchange = e => e.target.files[0] && e.target.files[0].text().then(take);
    const dz = $('#csvDz');
    dz.ondragover = e => { e.preventDefault(); dz.classList.add('over'); };
    dz.ondragleave = () => dz.classList.remove('over');
    dz.ondrop = e => { e.preventDefault(); dz.classList.remove('over'); e.dataTransfer.files[0] && e.dataTransfer.files[0].text().then(take); };
    $('#csvParse').onclick = () => take($('#csvTxt').value);
    $('#expCsv').onclick = exportCsv;
    $('#expJson').onclick = exportBackup;
    $('#impJson').onchange = e => e.target.files[0] && e.target.files[0].text().then(restoreBackup);
    $$('[data-undo]').forEach(b => b.onclick = () => {
      const imp = db.imports.find(i => i.id === b.dataset.undo); const ids = new Set(imp.ids);
      db.trades = db.trades.filter(t => !ids.has(t.id)); db.imports = db.imports.filter(i => i !== imp); TM.save(); toast(`Removed ${ids.size} imported trades`); render();
    });
    if (ui.csv) preview();
  }
  function parseCsv(txt) {
    const rows = []; let row = [], cur = '', q = false;
    for (let i = 0; i < txt.length; i++) {
      const c = txt[i];
      if (q) { if (c === '"') { if (txt[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
      else if (c === '"') q = true;
      else if (c === ',' || c === ';' || c === '\t') { row.push(cur); cur = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && txt[i + 1] === '\n') i++; row.push(cur); if (row.some(x => x.trim())) rows.push(row); row = []; cur = ''; }
      else cur += c;
    }
    row.push(cur); if (row.some(x => x.trim())) rows.push(row);
    const head = (rows.shift() || []).map(h => h.trim());
    const csv = { head, rows, dayFirst: false, map: guessMap(head) };
    // Day-first if any slash date has a first part above 12.
    if (csv.map.date >= 0) csv.dayFirst = rows.some(r => { const m = String(r[csv.map.date] || '').match(/^(\d{1,2})[/.-](\d{1,2})[/.-]\d{2,4}/); return m && +m[1] > 12; });
    return csv;
  }

  // Column guessing: exact normalized header names first, then "contains" with ban words.
  const CSV_FIELDS = {
    date: { label: 'Date / open time', exact: ['date', 'tradedate', 'opendate', 'entrydate', 'opentime', 'entrytime', 'datetime', 'timestamp', 'opened', 'boughttimestamp', 'entrydatetime'], has: ['date', 'opened'], ban: ['close', 'exit', 'sold'] },
    time: { label: 'Entry time (if separate)', exact: ['time', 'entrytime', 'opentime'], has: [], ban: [] },
    exitTime: { label: 'Close time', exact: ['exittime', 'closetime', 'soldtimestamp', 'closedate', 'exitdate', 'closed'], has: ['close', 'exit'], ban: ['price'] },
    symbol: { label: 'Symbol', exact: ['symbol', 'instrument', 'contract', 'ticker', 'market', 'product'], has: ['symbol', 'instrument', 'contract', 'ticker'], ban: [] },
    side: { label: 'Side', exact: ['side', 'direction', 'buysell', 'bs', 'action', 'longshort'], has: ['side', 'direction'], ban: [] },
    entry: { label: 'Entry price', exact: ['entryprice', 'openprice', 'avgentryprice', 'avgentry', 'priceopen', 'entry', 'open', 'avgopenprice'], has: ['entryprice', 'openprice', 'avgentry'], ban: [] },
    exit: { label: 'Exit price', exact: ['exitprice', 'closeprice', 'avgexitprice', 'avgexit', 'priceclose', 'exit', 'close', 'avgcloseprice'], has: ['exitprice', 'closeprice', 'avgexit'], ban: [] },
    buy: { label: 'Buy price (no side column)', exact: ['buyprice', 'avgbuyprice', 'boughtprice'], has: ['buyprice'], ban: [] },
    sell: { label: 'Sell price (no side column)', exact: ['sellprice', 'avgsellprice', 'soldprice'], has: ['sellprice'], ban: [] },
    qty: { label: 'Quantity', exact: ['qty', 'quantity', 'size', 'contracts', 'volume', 'lots', 'shares', 'filledqty'], has: ['qty', 'quantity', 'contracts', 'lots'], ban: ['price'] },
    pnl: { label: 'Net P&L', exact: ['pnl', 'pl', 'profit', 'netpnl', 'netprofit', 'realizedpnl', 'profitloss', 'netpl', 'grosspnl'], has: ['pnl', 'profit'], ban: [] },
    commission: { label: 'Commission', exact: ['commission', 'commissions', 'comm'], has: ['commission'], ban: [] },
    fees: { label: 'Fees', exact: ['fees', 'fee', 'otherfees', 'exchangefees'], has: ['fee'], ban: [] }
  };
  function guessMap(head) {
    const norm = head.map(h => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
    const map = {}, used = new Set();
    Object.keys(CSV_FIELDS).forEach(k => map[k] = -1);
    for (const pass of ['exact', 'has']) {
      for (const [k, f] of Object.entries(CSV_FIELDS)) {
        if (map[k] >= 0) continue;
        const i = norm.findIndex((h, j) => !used.has(j) && (pass === 'exact' ? f.exact.includes(h) : f.has.some(x => h.includes(x)) && !f.ban.some(b => h.includes(b))));
        if (i >= 0) { map[k] = i; used.add(i); }
      }
    }
    return map;
  }
  // Parse dates by hand so "2026-11-24" stays local and DD/MM/YYYY works.
  function parseDT(s, dayFirst) {
    s = String(s || '').trim();
    let y, mo, d, rest, m;
    if ((m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(.*)$/))) { [, y, mo, d, rest] = m; }
    else if ((m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})(.*)$/))) { const [, a, b, yy, r] = m; y = yy.length === 2 ? '20' + yy : yy; [d, mo] = dayFirst ? [a, b] : [b, a]; rest = r; }
    else return { date: '', time: '' };
    if (+mo < 1 || +mo > 12 || +d < 1 || +d > 31) return { date: '', time: '' };
    const date = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    return { date, time: parseTime(rest) };
  }
  function parseTime(s) {
    const m = String(s || '').match(/(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?\s*(am|pm)?/i);
    if (!m) return '';
    let h = +m[1]; const ap = (m[3] || '').toLowerCase();
    if (ap === 'pm' && h < 12) h += 12; if (ap === 'am' && h === 12) h = 0;
    return `${String(h).padStart(2, '0')}:${m[2]}`;
  }
  const csvNum = s => { const t = String(s ?? '').trim().replace(/[$,\s]/g, '').replace(/^\((.*)\)$/, '-$1'); return t === '' ? NaN : +t; };
  function buildTrades(csv) {
    const { map, rows, dayFirst } = csv;
    return rows.map(r => {
      const g = k => map[k] >= 0 ? String(r[map[k]] ?? '').trim() : '';
      const open = parseDT(g('date'), dayFirst), close = parseDT(g('exitTime'), dayFirst);
      let date = open.date, time = parseTime(g('time')) || open.time;
      let dir = /sell|short|^s$/i.test(g('side')) ? 'short' : 'long';
      let entry = csvNum(g('entry')), exit = csvNum(g('exit'));
      if (map.side < 0 && map.buy >= 0 && map.sell >= 0 && (map.entry < 0 || map.exit < 0)) {
        // Buy/sell price pair: whichever leg came first is the entry.
        const closeKey = close.date + (close.time || ''), openKey = date + (time || '');
        dir = close.date && closeKey < openKey ? 'short' : 'long';
        if (dir === 'short') { date = close.date; time = close.time; }
        entry = csvNum(dir === 'long' ? g('buy') : g('sell')); exit = csvNum(dir === 'long' ? g('sell') : g('buy'));
      }
      // Strip futures month codes (MNQZ5, NQH26) when the root is a known contract.
      let symbol = g('symbol').toUpperCase().split(/[\s.:]/)[0];
      const mm = symbol.match(/^([A-Z0-9]+?)[FGHJKMNQUVXZ]\d{1,2}$/);
      if (mm && TM.SPEC[mm[1]]) symbol = mm[1];
      const sp = TM.SPEC[symbol];
      const qty = Math.abs(csvNum(g('qty')));
      const t = {
        symbol, date, time, exitTime: '', dir, entry: isFinite(entry) ? entry : '', exit: isFinite(exit) ? exit : '', qty: isFinite(qty) ? qty : '',
        pv: sp ? sp.pv : 1, commission: isFinite(csvNum(g('commission'))) ? Math.abs(csvNum(g('commission'))) : '', fees: isFinite(csvNum(g('fees'))) ? Math.abs(csvNum(g('fees'))) : ''
      };
      if (close.date === date && close.time) t.exitTime = close.time;
      const pnlCell = csvNum(g('pnl'));
      if (map.pnl >= 0 && isFinite(pnlCell)) { t.pnlMode = 'manual'; t.manualPnl = pnlCell; } else t.pnlMode = 'auto';
      t.pnl = TM.pnlOf(t);
      t.problem = !symbol ? 'no symbol' : !date ? 'bad date' : t.pnlMode === 'auto' && (t.entry === '' || t.exit === '' || !t.qty) ? 'prices or qty not numeric' : '';
      return t;
    });
  }
  function preview() {
    const csv = ui.csv, ts = buildTrades(csv);
    const key = t => [t.date, t.time, t.symbol, t.dir, (+t.pnl).toFixed(2)].join('|');
    const have = new Set(db.trades.filter(t => t.account === acc()).map(key));
    ts.forEach(t => t.dup = have.has(key(t)));
    const good = ts.filter(t => !t.problem && !t.dup);
    const opts = sel => `<option value="-1">— not in file —</option>` + csv.head.map((h, i) => `<option value="${i}" ${i === sel ? 'selected' : ''}>${esc(h)}</option>`).join('');
    $('#csvPrev').innerHTML = `
      <div class="field-label" style="margin-bottom:10px">Column mapping · check each guess</div>
      <div class="row" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr));margin-top:0">
        ${Object.entries(CSV_FIELDS).map(([k, f]) => `<label class="field" style="margin-bottom:6px"><span>${f.label}</span><select data-map="${k}">${opts(csv.map[k])}</select></label>`).join('')}
      </div>
      <label class="check"><input type="checkbox" id="dayFirst" ${csv.dayFirst ? 'checked' : ''}><span>Dates are day-first (DD/MM/YYYY)</span></label>
      <table class="t"><tr><th>Status</th><th>Date</th><th>Symbol</th><th>Side</th><th>Entry</th><th>Exit</th><th>Qty</th><th>P&L</th></tr>
      ${ts.slice(0, 50).map(t => `<tr><td>${t.dup ? '<span class="muted">duplicate</span>' : !t.problem ? '<span class="pos">ok</span>' : `<span class="neg">${t.problem}</span>`}</td><td>${t.date} ${t.time}</td><td>${esc(t.symbol)}</td><td>${t.dir}</td><td>${esc(t.entry)}</td><td>${esc(t.exit)}</td><td>${esc(t.qty)}</td><td class="${cls(t.pnl)}">${money(t.pnl)}</td></tr>`).join('')}</table>
      ${ts.length > 50 ? `<div class="muted" style="margin-top:6px">…and ${ts.length - 50} more rows</div>` : ''}
      <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:12px"><button class="btn" id="csvCancel">Cancel</button><button class="btn primary" id="csvGo" ${good.length ? '' : 'disabled'}>Import ${good.length} trades</button></div>`;
    $$('[data-map]').forEach(s => s.onchange = () => { csv.map[s.dataset.map] = +s.value; preview(); });
    $('#dayFirst').onchange = e => { csv.dayFirst = e.target.checked; preview(); };
    $('#csvCancel').onclick = () => { ui.csv = null; render(); };
    $('#csvGo').onclick = () => {
      const ids = [];
      good.forEach(t => { const id = TM.uid(); ids.push(id); const c = { ...t }; delete c.problem; delete c.dup; db.trades.push(Object.assign(c, { id, account: acc(), assetClass: TM.SPEC[t.symbol] ? 'Futures' : 'Other', tradeType: 'Day trade', session: '', followedPlan: '', grade: '', notes: 'Imported from CSV', shots: [], duration: durationMin(t.time, t.exitTime), created: Date.now() })); });
      const n = db.trades.length;
      db.imports.push({ id: TM.uid(), account: acc(), at: Date.now(), ids });
      if (!TM.save()) { db.trades.splice(n - ids.length, ids.length); db.imports.pop(); return; }
      ui.csv = null; toast(`Imported ${ids.length} trades`); render();
    };
  }
  function exportCsv() {
    const cols = ['date', 'time', 'exitTime', 'symbol', 'dir', 'assetClass', 'tradeType', 'session', 'entry', 'exit', 'qty', 'pv', 'commission', 'fees', 'pnl', 'plannedRR', 'rr', 'grade', 'followedPlan', 'notes'];
    const q = v => /[",\n]/.test(String(v ?? '')) ? '"' + String(v).replace(/"/g, '""') + '"' : (v ?? '');
    const lines = [cols.join(',')].concat(TM.accountTrades(acc()).map(t => cols.map(c => q(c === 'pnl' ? (+t.pnl).toFixed(2) : t[c])).join(',')));
    download(`tidemark-${accObj().name.replace(/\W+/g, '_')}.csv`, lines.join('\n'), 'text/csv');
  }
  // Backup = journal data plus every screenshot, in one JSON file.
  function exportBackup() { download(`tidemark-backup-${today()}.json`, JSON.stringify({ ...db, _images: TM.img }), 'application/json'); }
  async function restoreBackup(txt) {
    let d;
    try { d = JSON.parse(txt); if (!d.trades || !d.accounts) throw 0; } catch (_) { toast('Not a Tidemark backup file'); return; }
    if (!confirm('Replace everything in this browser with the backup? Current trades and screenshots will be overwritten.')) return;
    const images = d._images || {}; delete d._images;
    try {
      await TM.clearImages();
      for (const [id, url] of Object.entries(images)) await TM.putImage(url, id);
    } catch (e) { toast('Screenshots could not be restored'); }
    Object.keys(db).forEach(k => delete db[k]); Object.assign(db, d); db.session = true;
    if (TM.save()) { toast('Backup restored'); boot(); }
  }
  function download(name, text, type) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  /* ================= TRADES ================= */
  function trades(view) {
    const F = ui.filters;
    let list = TM.accountTrades(acc()).slice();
    const pass = t => (!F.grade || t.grade === F.grade) && (!F.dir || t.dir === F.dir) && (!F.type || t.tradeType === F.type) &&
      (!F.result || (F.result === 'win' ? t.pnl > 0 : F.result === 'loss' ? t.pnl < 0 : t.pnl === 0)) &&
      (!F.asset || t.assetClass === F.asset) && (!F.session || t.session === F.session) && (!F.month || t.date.startsWith(F.month)) &&
      (!F.plan || t.followedPlan === F.plan) && (!F.q || (t.symbol + ' ' + (t.notes || '')).toLowerCase().includes(F.q.toLowerCase()));
    list = list.filter(pass);
    const sorts = { new: (a, b) => b.date.localeCompare(a.date) || (b.time || '').localeCompare(a.time || ''), old: (a, b) => a.date.localeCompare(b.date), hi: (a, b) => b.pnl - a.pnl, lo: (a, b) => a.pnl - b.pnl, grade: (a, b) => gradeRank(a.grade) - gradeRank(b.grade) };
    list.sort(sorts[F.sort || 'new']);
    const months = [...new Set(TM.accountTrades(acc()).map(t => t.date.slice(0, 7)))].sort().reverse();
    const active = Object.entries(F).filter(([k, v]) => v && k !== 'sort' && k !== 'q').length;
    const sel = (k, opts) => `<select data-f="${k}">${opts.map(([v, l]) => `<option value="${v}" ${(F[k] || '') === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
    const s = TM.stats(list);
    view.innerHTML = `
      <div class="toolbar"><div><div class="kicker">Visual journal</div></div><div class="grow"></div>
        <input type="search" id="tq" placeholder="Search symbol or notes" value="${esc(F.q || '')}" style="max-width:240px">
        <button class="btn" id="fToggle">Filters ${active ? `<span class="badge" style="background:var(--accent);color:#fff">${active}</span>` : ''}</button>
        <button class="btn primary" data-go="log">+ Log trade</button></div>
      <div class="card filters ${ui.showFilters ? '' : 'hidden'}" id="fBox">
        <label class="field"><span>Grade</span>${sel('grade', [['', 'All'], ['A+', 'A+'], ['A', 'A'], ['B', 'B'], ['C', 'C'], ['F', 'F']])}</label>
        <label class="field"><span>Direction</span>${sel('dir', [['', 'Long & short'], ['long', 'Long'], ['short', 'Short']])}</label>
        <label class="field"><span>Trade type</span>${sel('type', [['', 'All'], ['Scalp', 'Scalp'], ['Day trade', 'Day'], ['Swing trade', 'Swing'], ['Position trade', 'Position']])}</label>
        <label class="field"><span>Result</span>${sel('result', [['', 'All'], ['win', 'Win'], ['loss', 'Loss'], ['be', 'Break even']])}</label>
        <label class="field"><span>Asset class</span>${sel('asset', [['', 'All'], ...['Futures', 'Forex', 'Stocks / ETFs', 'Crypto', 'Options', 'CFD', 'Other'].map(x => [x, x])])}</label>
        <label class="field"><span>Session</span>${sel('session', [['', 'All'], ...['Asia', 'London', 'NY AM', 'NY PM', 'No session'].map(x => [x, x])])}</label>
        <label class="field"><span>Month</span>${sel('month', [['', 'All months'], ...months.map(m => [m, MON[+m.slice(5) - 1] + ' ' + m.slice(0, 4)])])}</label>
        <label class="field"><span>Plan review</span>${sel('plan', [['', 'All'], ['yes', 'Plan followed'], ['no', 'Rule break']])}</label>
        <label class="field"><span>Sort</span>${sel('sort', [['new', 'Newest first'], ['old', 'Oldest first'], ['hi', 'Highest P&L'], ['lo', 'Lowest P&L'], ['grade', 'Best grade']])}</label>
        <div style="display:flex;align-items:end;margin-bottom:14px"><button class="btn block" id="fReset">Reset filters</button></div>
      </div>
      <div class="muted" style="margin-bottom:12px;font-size:12.5px">${list.length} trades · net <b class="mono ${cls(s.net)}">${money(s.net)}</b> · win rate ${pct(s.winRate)}</div>
      ${list.length ? `<div class="trade-grid">${list.map(t => `
        <div class="card tcard" data-trade="${t.id}">
          <div class="img">${t.shots && t.shots.length ? `<img src="${src(t.shots[t.cover || 0])}" alt="">` : `<span class="mono">${esc(t.symbol)}</span>`}</div>
          <div class="body"><div class="line"><span class="sym">${esc(t.symbol)} <span class="pill ${t.dir}">${t.dir === 'long' ? '↑ LONG' : '↓ SHORT'}</span></span><b class="mono ${cls(t.pnl)}">${money(t.pnl)}</b></div>
          <div class="meta">${t.date}${t.time ? ' · ' + t.time : ''}${t.session ? ' · ' + esc(t.session) : ''}${t.grade ? ' · <b>' + esc(t.grade) + '</b>' : ''}${t.followedPlan === 'no' ? ' · <span class="neg">rule break</span>' : ''}</div></div>
        </div>`).join('')}</div>` : '<div class="empty">No trades match. Log one or clear the filters.</div>'}`;
    $('#fToggle').onclick = () => { ui.showFilters = !ui.showFilters; $('#fBox').classList.toggle('hidden'); };
    $$('[data-f]').forEach(s => s.onchange = () => { F[s.dataset.f] = s.value; render(); });
    $('#fReset').onclick = () => { ui.filters = {}; render(); };
    let tq; $('#tq').oninput = e => { clearTimeout(tq); tq = setTimeout(() => { F.q = e.target.value; render(); const i = $('#tq'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250); };
    $$('[data-go]', view).forEach(b => b.onclick = () => go(b.dataset.go));
    $$('[data-trade]', view).forEach(b => b.onclick = () => openTrade(b.dataset.trade));
  }
  const gradeRank = g => ['A+', 'A', 'B', 'C', 'F'].indexOf(g) + 1 || 9;

  function openTrade(id) {
    const t = db.trades.find(x => x.id === id); if (!t) return;
    const root = $('#modalRoot');
    root.innerHTML = `<div class="modal-back" id="mb"><div class="card modal">
      <div class="card-head"><div><div class="kicker">${t.date}${t.time ? ' · ' + t.time : ''}</div><h3 style="font-size:22px;margin-top:6px">${esc(t.symbol)} <span class="pill ${t.dir}">${t.dir.toUpperCase()}</span></h3></div>
        <b class="mono ${cls(t.pnl)}" style="font-size:24px">${money(t.pnl)}</b></div>
      ${t.shots && t.shots.length ? `<div class="shots">${t.shots.map(s => `<img src="${src(s)}" alt="" data-zoom style="cursor:zoom-in">`).join('')}</div>` : ''}
      <div class="kv">
        ${[['Entry', t.pnlMode === 'manual' ? '—' : t.entry], ['Exit', t.pnlMode === 'manual' ? '—' : t.exit], ['Size', t.qty || '—'], ['$ / point', t.pv || '—'], ['Costs', money((+t.commission || 0) + (+t.fees || 0))], ['Duration', t.duration ? t.duration + ' min' : '—'], ['Session', t.session || '—'], ['Plan', t.followedPlan === 'yes' ? 'Followed' : t.followedPlan === 'no' ? 'Rule break' : '—'], ['Bias', t.bias || '—'], ['Grade', t.grade || '—'], ['Planned R:R', t.plannedRR || '—'], ['Realized R:R', t.rr || '—'], ['Type', t.tradeType || '—'], ['Asset', t.assetClass || '—']].map(([k, v]) => `<div><span>${k}</span><b>${esc(v)}</b></div>`).join('')}
      </div>
      ${t.notes ? `<div style="margin-top:14px;white-space:pre-wrap;background:var(--raised);padding:12px;border-radius:10px">${esc(t.notes)}</div>` : ''}
      <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:16px">
        <button class="btn danger" id="mDel">Delete</button><div style="flex:1"></div><button class="btn" id="mClose">Close</button><button class="btn primary" id="mEdit">Edit</button></div>
    </div></div>`;
    const close = () => root.innerHTML = '';
    $('#mb').onclick = e => { if (e.target.id === 'mb') close(); };
    $$('[data-zoom]', root).forEach(i => i.onclick = () => {
      const lb = document.createElement('div'); lb.className = 'modal-back'; lb.style.zIndex = 70; lb.style.cursor = 'zoom-out';
      lb.innerHTML = `<img src="${i.src}" alt="" style="max-width:96vw;max-height:92vh;border-radius:10px">`;
      lb.onclick = () => lb.remove(); document.body.appendChild(lb);
    });
    $('#mClose').onclick = close;
    $('#mEdit').onclick = () => { close(); ui.editId = id; ui._loaded = false; ui.logTab = 'trade'; ui.noTradeMode = false; ui.view = 'log'; render(); };
    $('#mDel').onclick = () => { if (!confirm(`Delete this ${t.symbol} trade? This cannot be undone.`)) return; db.trades = db.trades.filter(x => x.id !== id); TM.save(); TM.deleteImages(t.shots).catch(() => {}); close(); toast('Trade deleted'); render(); };
    document.onkeydown = e => { if (e.key === 'Escape') close(); };
  }

  /* ================= PROP GUARD ================= */
  const PRESETS = {
    '50k-eval': { label: '50K evaluation (example)', target: 3000, dailyLoss: 1000, maxDD: 2000, trailing: true, lockAt: 1, consistency: true, consLimit: 50 },
    '100k-eval': { label: '100K evaluation (example)', target: 6000, dailyLoss: 2000, maxDD: 3000, trailing: true, lockAt: 1, consistency: true, consLimit: 50 },
    '150k-eval': { label: '150K evaluation (example)', target: 9000, dailyLoss: 3000, maxDD: 4500, trailing: true, lockAt: 1, consistency: true, consLimit: 50 },
    custom: { label: 'Custom rules', target: 0, dailyLoss: 0, maxDD: 0, trailing: false, lockAt: 0, consistency: false, consLimit: 40 }
  };
  function guard(view) {
    const g = db.guard[acc()] || Object.assign({ enabled: false, preset: 'custom' }, PRESETS.custom);
    const st = TM.guardStatus(acc());
    const meter = (label, used, total, invert) => {
      const p = total ? Math.max(0, Math.min(1, used / total)) : 0;
      return `<div class="guard-meter"><div class="top"><span>${label}</span><span class="mono">${money(used, 0)} / ${money(total, 0)}</span></div><div class="bar2" style="height:8px"><i style="width:${p * 100}%;background:${invert ? (p > .7 ? 'var(--loss)' : p > .4 ? '#f5b942' : 'var(--profit)') : 'var(--accent)'}"></i></div></div>`;
    };
    view.innerHTML = `<div class="grid g-main">
      <form class="card" id="gf">
        <div class="kicker">Prop guard</div><h3 style="font-size:20px;margin:6px 0 4px">Account guardrails</h3>
        <p class="muted" style="margin-top:0">Start from an example preset, then match the numbers to your own firm's rule page. Firms change rules often, and your firm's dashboard is final.</p>
        <label class="field"><span>Preset</span><select name="preset">${Object.entries(PRESETS).map(([k, v]) => `<option value="${k}" ${g.preset === k ? 'selected' : ''}>${v.label}</option>`).join('')}</select></label>
        <div class="row" style="margin-top:0">
          <label class="field"><span>Label</span><input type="text" name="label" value="${esc(g.label)}"></label>
          <label class="field"><span>Profit target ($)</span><input type="number" name="target" value="${g.target}"></label>
          <label class="field"><span>Daily loss limit ($)</span><input type="number" name="dailyLoss" value="${g.dailyLoss}"></label>
          <label class="field"><span>Max drawdown ($)</span><input type="number" name="maxDD" value="${g.maxDD}"></label>
          <label class="field"><span>Trail locks at balance ($)</span><input type="number" name="lockAt" value="${g.lockAt}"></label>
          <label class="field"><span>Consistency limit (%)</span><input type="number" name="consLimit" value="${g.consLimit}"></label>
        </div>
        <label class="check"><input type="checkbox" name="enabled" ${g.enabled ? 'checked' : ''}><span>Enable guard<small>Show status in the top bar.</small></span></label>
        <label class="check"><input type="checkbox" name="trailing" ${g.trailing ? 'checked' : ''}><span>Trailing drawdown (end of day)<small>Floor follows the highest end-of-day balance until it reaches the lock balance.</small></span></label>
        <label class="check"><input type="checkbox" name="consistency" ${g.consistency ? 'checked' : ''}><span>Consistency rule<small>Warn when the best day is too large a share of total profit.</small></span></label>
        <div style="display:flex;justify-content:flex-end;gap:10px"><button class="btn primary">Save rules</button></div>
      </form>
      <div class="card" style="align-self:start"><div class="card-head"><h3>Live status</h3><span class="guard-pill" style="cursor:default"><span class="dot ${st.state === 'off' ? '' : st.state}"></span>${st.state === 'off' ? 'Off' : st.state === 'bad' ? 'Breached' : st.state === 'warn' ? 'Warning' : 'OK'}</span></div>
        ${st.state === 'off' ? '<div class="empty">Enable the guard to track drawdown and targets.</div>' : `
          <div class="kv" style="margin-bottom:16px"><div><span>Balance</span><b>${money(st.bal)}</b></div><div><span>Drawdown floor</span><b class="neg">${st.floor == null ? '—' : money(st.floor)}</b></div><div><span>Room to floor</span><b>${isFinite(st.roomDD) ? money(st.roomDD) : '—'}</b></div><div><span>Today</span><b class="${cls(st.todayPnl)}">${money(st.todayPnl)}</b></div></div>
          ${g.maxDD ? meter('Drawdown used', Math.max(0, +g.maxDD - st.roomDD), +g.maxDD, true) : ''}
          ${g.dailyLoss ? meter('Daily loss used', Math.max(0, -st.todayPnl), +g.dailyLoss, true) : ''}
          ${st.target ? meter('Profit target', Math.max(0, st.profit), st.target) : ''}
          ${g.consistency ? `<div class="muted" style="font-size:12.5px">Best day = <b class="mono">${st.consPct.toFixed(1)}%</b> of total profit (limit ${g.consLimit}%).</div>` : ''}
          ${st.warn.length ? `<div style="margin-top:12px;color:#f5b942">${st.warn.join(' · ')}</div>` : ''}`}
      </div></div>`;
    const f = $('#gf');
    f.preset.onchange = () => {
      const p = PRESETS[f.preset.value], a = accObj();
      // Trail locks once the floor reaches start + $100 (common pattern); user can edit.
      Object.entries(p).forEach(([k, v]) => { if (!f[k]) return; if (f[k].type === 'checkbox') f[k].checked = v; else f[k].value = k === 'lockAt' && v ? a.start + 100 : v; });
    };
    f.onsubmit = e => {
      e.preventDefault();
      db.guard[acc()] = { preset: f.preset.value, label: f.label.value, target: +f.target.value, dailyLoss: +f.dailyLoss.value, maxDD: +f.maxDD.value, lockAt: +f.lockAt.value, consLimit: +f.consLimit.value, enabled: f.enabled.checked, trailing: f.trailing.checked, consistency: f.consistency.checked };
      TM.save(); toast('Guard rules saved'); render();
    };
  }

  /* ================= SETTINGS ================= */
  function settings(view) {
    const tabs = [['profile', 'Profile'], ['accounts', 'Accounts'], ['data', 'Data']];
    view.innerHTML = `<div class="seg subtabs" id="stTabs">${tabs.map(([v, l]) => `<button data-v="${v}" class="${ui.settingsTab === v ? 'on' : ''}">${l}</button>`).join('')}</div><div id="stBody"></div>`;
    $$('#stTabs button').forEach(b => b.onclick = () => { ui.settingsTab = b.dataset.v; render(); });
    const body = $('#stBody');
    if (ui.settingsTab === 'profile') {
      body.innerHTML = `<form class="card" id="pf" style="max-width:560px"><h3 style="margin-top:0">Profile</h3>
        <label class="field"><span>Display name</span><input type="text" name="name" value="${esc(db.profile.name)}" maxlength="40"></label>
        <p class="muted" style="font-size:12px">Dates and times use this device's clock (${esc(Intl.DateTimeFormat().resolvedOptions().timeZone)}).</p>
        <div style="display:flex;gap:10px;justify-content:space-between"><button type="button" class="btn" id="lock">Lock journal</button><button class="btn primary">Save profile</button></div></form>`;
      $('#pf').onsubmit = e => { e.preventDefault(); db.profile.name = e.target.name.value.trim() || 'Trader'; TM.save(); toast('Profile saved'); render(); };
      $('#lock').onclick = () => { db.session = false; TM.save(); showGate(); };
    } else if (ui.settingsTab === 'accounts') {
      body.innerHTML = `<div class="grid g-2">
        <div class="card"><h3 style="margin-top:0">Your accounts</h3>${db.accounts.map(a => `
          <div style="display:grid;grid-template-columns:1fr 130px auto;gap:8px;align-items:center;margin-bottom:8px" data-acc="${a.id}">
            <input type="text" value="${esc(a.name)}" data-k="name"><input type="number" value="${a.start}" data-k="start">
            <button class="btn sm ${a.id === acc() ? 'primary' : ''}" data-use>${a.id === acc() ? 'Active' : 'Use'}</button></div>`).join('')}
          <button class="btn" id="saveAccs" style="margin-top:6px">Save names and balances</button></div>
        <form class="card" id="newAcc"><h3 style="margin-top:0">Create account</h3>
          <label class="field"><span>Account name</span><input type="text" name="name" required placeholder="Eval #2"></label>
          <label class="field"><span>Starting balance</span><input type="number" name="start" value="50000" required></label>
          <div class="chips" style="margin-bottom:14px">${[25, 50, 100, 150].map(k => `<button type="button" class="chip" data-amt="${k * 1000}">${k}K</button>`).join('')}</div>
          <button class="btn primary">Create account</button></form></div>`;
      $$('[data-amt]').forEach(b => b.onclick = () => $('#newAcc').start.value = b.dataset.amt);
      $$('[data-use]').forEach(b => b.onclick = () => { db.activeAccount = b.closest('[data-acc]').dataset.acc; TM.save(); render(); });
      $('#saveAccs').onclick = () => { $$('[data-acc]').forEach(r => { const a = db.accounts.find(x => x.id === r.dataset.acc); a.name = $('[data-k=name]', r).value.trim() || a.name; a.start = +$('[data-k=start]', r).value || 0; }); TM.save(); toast('Accounts saved'); render(); };
      $('#newAcc').onsubmit = e => { e.preventDefault(); const a = { id: TM.uid(), name: e.target.name.value.trim(), start: +e.target.start.value }; db.accounts.push(a); db.activeAccount = a.id; TM.save(); toast('Account created'); render(); };
    } else {
      const used = (JSON.stringify(db).length / 1024 / 1024).toFixed(2);
      body.innerHTML = `<div class="grid g-2">
        <div class="card"><h3 style="margin-top:0">Your data</h3><p class="muted">Everything is stored in this browser (${used} MB used of about 5 MB). Clearing browser data deletes it. Export backups regularly.</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="dJson">Export JSON backup</button><button class="btn" id="dCsv">Export trades CSV</button></div></div>
        <div class="card"><h3 style="margin-top:0">Danger zone</h3>
          <p class="muted">Reset clears every trade, no-trade day and import in <b>${esc(accObj().name)}</b>.</p><button class="btn danger" id="dReset">Reset this account</button>
          <p class="muted" style="margin-top:18px">Delete removes the profile, all accounts and all trades from this browser.</p><button class="btn danger" id="dAll">Delete all journal data</button></div></div>`;
      $('#dJson').onclick = exportBackup;
      $('#dCsv').onclick = exportCsv;
      $('#dReset').onclick = () => { if (!confirm(`Delete every trade in "${accObj().name}"? This cannot be undone.`)) return; TM.deleteImages(db.trades.filter(t => t.account === acc()).flatMap(t => t.shots || [])).catch(() => {}); db.trades = db.trades.filter(t => t.account !== acc()); db.noTrade = db.noTrade.filter(t => t.account !== acc()); db.imports = db.imports.filter(t => t.account !== acc()); TM.save(); toast('Account reset'); render(); };
      $('#dAll').onclick = () => { if (!confirm('Delete the whole journal from this browser? This cannot be undone. Export a backup first if you need one.')) return; localStorage.removeItem('tidemark.v1'); TM.clearImages().finally(() => location.reload()); };
    }
  }

  window.addEventListener('resize', () => { if (!$('#gate').classList.contains('hidden')) gateCanvas(); });
  boot();
})();
