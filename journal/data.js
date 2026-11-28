/* Tidemark data layer: symbols, storage, stats. Everything lives in localStorage. */
(function () {
  'use strict';

  // Contract specs: pv = dollars per 1.0 price move per contract/lot, tick = minimum price step.
  // Futures values are standard CME Group contract sizes; check your broker if a P&L looks off. Forex pv is per standard lot (100k)
  // and only exact for pairs quoted in USD; others default to 1 and can be edited in the form.
  const SYMBOLS = {
    'Equity index futures': [
      ['ES', 'E-mini S&P 500', 50, 0.25], ['MES', 'Micro E-mini S&P 500', 5, 0.25],
      ['NQ', 'E-mini Nasdaq 100', 20, 0.25], ['MNQ', 'Micro E-mini Nasdaq 100', 2, 0.25],
      ['YM', 'E-mini Dow', 5, 1], ['MYM', 'Micro E-mini Dow', 0.5, 1],
      ['RTY', 'E-mini Russell 2000', 50, 0.1], ['M2K', 'Micro E-mini Russell 2000', 5, 0.1]
    ],
    'Energy & metals futures': [
      ['CL', 'Crude Oil', 1000, 0.01], ['MCL', 'Micro Crude Oil', 100, 0.01],
      ['NG', 'Natural Gas', 10000, 0.001], ['GC', 'Gold', 100, 0.1], ['MGC', 'Micro Gold', 10, 0.1],
      ['SI', 'Silver', 5000, 0.005], ['SIL', 'Micro Silver', 1000, 0.005], ['HG', 'Copper', 25000, 0.0005]
    ],
    'Rates & FX futures': [
      ['ZB', '30-Year T-Bond', 1000, 1 / 32], ['ZN', '10-Year T-Note', 1000, 1 / 64],
      ['6E', 'Euro FX', 125000, 0.00005], ['6B', 'British Pound', 62500, 0.0001],
      ['6A', 'Australian Dollar', 100000, 0.00005], ['6J', 'Japanese Yen', 12500000, 0.0000005]
    ],
    'Crypto futures': [
      ['BTC', 'Bitcoin Futures', 5, 5], ['MBT', 'Micro Bitcoin', 0.1, 5],
      ['ETH', 'Ether Futures', 50, 0.5], ['MET', 'Micro Ether', 0.1, 0.5]
    ],
    'Forex (per lot)': [
      ['EURUSD', 'Euro / US Dollar', 100000, 0.00001], ['GBPUSD', 'Pound / US Dollar', 100000, 0.00001],
      ['AUDUSD', 'Aussie / US Dollar', 100000, 0.00001], ['NZDUSD', 'Kiwi / US Dollar', 100000, 0.00001],
      ['XAUUSD', 'Gold spot (100 oz lot)', 100, 0.01], ['USDJPY', 'US Dollar / Yen (edit point value)', 1, 0.001]
    ],
    'Stocks / ETFs / crypto spot': [
      ['SPY', 'SPDR S&P 500 ETF', 1, 0.01], ['QQQ', 'Invesco QQQ', 1, 0.01], ['AAPL', 'Apple', 1, 0.01],
      ['NVDA', 'NVIDIA', 1, 0.01], ['TSLA', 'Tesla', 1, 0.01], ['BTCUSD', 'Bitcoin / USD', 1, 0.01],
      ['ETHUSD', 'Ether / USD', 1, 0.01], ['NAS100', 'Nasdaq 100 CFD', 1, 0.1], ['US30', 'US 30 CFD', 1, 1]
    ]
  };
  const SPEC = {};
  Object.values(SYMBOLS).flat().forEach(([s, n, pv, tick]) => { SPEC[s] = { name: n, pv, tick }; });

  const KEY = 'tidemark.v1';
  const blank = () => ({
    profile: null, // {name, tz}
    session: false,
    accounts: [], // {id,name,start}
    activeAccount: null,
    trades: [], // see makeTrade
    noTrade: [], // {id,account,date,reason}
    notes: '',
    guard: {}, // per account
    imports: [] // {id, account, at, ids:[]}
  });

  let db;
  function load() {
    try { db = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY) || '{}')); }
    catch (e) { db = blank(); }
    return db;
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(db)); return true; }
    catch (e) { alert('Browser storage is full. Remove some screenshots or export and reset an account.'); return false; }
  }
  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  // Local calendar date (YYYY-MM-DD). Never use toISOString for dates: it is UTC.
  const localISO = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  /* ---------- screenshots in IndexedDB (localStorage is ~5 MB) ---------- */
  const img = {}; // id -> dataURL cache, filled at boot
  let idb;
  function idbOpen() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('tidemark-images', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('shots');
      r.onsuccess = () => { idb = r.result; res(); };
      r.onerror = () => rej(r.error);
    });
  }
  function idbTx(mode, fn) {
    return new Promise((res, rej) => {
      const tx = idb.transaction('shots', mode), st = tx.objectStore('shots');
      const out = fn(st);
      tx.oncomplete = () => res(out && out.result);
      tx.onerror = () => rej(tx.error);
    });
  }
  async function loadImages() {
    await idbOpen();
    await new Promise(res => {
      const tx = idb.transaction('shots'), cur = tx.objectStore('shots').openCursor();
      cur.onsuccess = () => { const c = cur.result; if (c) { img[c.key] = c.value; c.continue(); } else res(); };
      cur.onerror = () => res();
    });
  }
  async function putImage(dataUrl, id = 'img_' + uid()) { await idbTx('readwrite', st => st.put(dataUrl, id)); img[id] = dataUrl; return id; }
  async function deleteImages(ids) { if (!ids || !ids.length) return; await idbTx('readwrite', st => ids.forEach(id => st.delete(id))); ids.forEach(id => delete img[id]); }
  async function clearImages() { await idbTx('readwrite', st => st.clear()); Object.keys(img).forEach(k => delete img[k]); }
  // Remove stored images no trade references (e.g. form abandoned after upload).
  function orphanImages() { const used = new Set(db.trades.flatMap(t => t.shots || [])); return Object.keys(img).filter(k => !used.has(k)); }

  function pnlOf(t) {
    if (t.pnlMode === 'manual') return +t.manualPnl || 0;
    const e = +t.entry, x = +t.exit, q = +t.qty, pv = +t.pv || 1;
    if (!isFinite(e) || !isFinite(x) || !q) return 0;
    const gross = (t.dir === 'short' ? e - x : x - e) * q * pv;
    return gross - (+t.commission || 0) - (+t.fees || 0);
  }

  function accountTrades(acc, rangeDays) {
    let list = db.trades.filter(t => t.account === acc);
    if (rangeDays) {
      const cut = new Date(); cut.setDate(cut.getDate() - rangeDays);
      const c = localISO(cut);
      list = list.filter(t => t.date >= c);
    }
    return list.sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
  }

  function stats(list) {
    const pn = list.map(t => t.pnl);
    const wins = pn.filter(p => p > 0), losses = pn.filter(p => p < 0);
    const gw = wins.reduce((a, b) => a + b, 0), gl = -losses.reduce((a, b) => a + b, 0);
    const net = gw - gl;
    const byDay = {};
    list.forEach(t => { byDay[t.date] = (byDay[t.date] || 0) + t.pnl; });
    const dayVals = Object.values(byDay);
    const dayWins = dayVals.filter(v => v > 0).length;
    const dayDecided = dayVals.filter(v => v !== 0).length;
    // drawdown on cumulative curve
    let peak = 0, cum = 0, maxDD = 0;
    pn.forEach(p => { cum += p; peak = Math.max(peak, cum); maxDD = Math.max(maxDD, peak - cum); });
    const rs = list.filter(t => t.pnl > 0 && isFinite(+t.rr) && t.rr !== '' && t.rr != null).map(t => +t.rr);
    return {
      n: list.length, net, gw, gl,
      wins: wins.length, losses: losses.length, be: pn.length - wins.length - losses.length,
      winRate: wins.length + losses.length ? wins.length / (wins.length + losses.length) : 0,
      pf: gl ? gw / gl : (gw ? Infinity : 0),
      avgWin: wins.length ? gw / wins.length : 0,
      avgLoss: losses.length ? gl / losses.length : 0,
      dayWinRate: dayDecided ? dayWins / dayDecided : 0,
      days: dayVals.length, byDay, maxDD,
      avgWinR: rs.length ? rs.reduce((a, b) => a + b, 0) / rs.length : null
    };
  }

  // Composite 0-100 score: win rate, profit factor, drawdown vs gross profit, day consistency, avg win/loss.
  function score(s) {
    if (!s.n) return 0;
    const wr = Math.min(s.winRate / 0.6, 1);
    const pf = Math.min((isFinite(s.pf) ? s.pf : 3) / 2.5, 1);
    const dd = s.gw ? Math.max(0, 1 - s.maxDD / s.gw) : 0;
    const cons = Math.min(s.dayWinRate / 0.6, 1);
    const wl = s.avgLoss ? Math.min((s.avgWin / s.avgLoss) / 2, 1) : (s.avgWin ? 1 : 0);
    // Shrink toward 0 until 20 trades so a lucky handful can't score high.
    const sample = Math.min(1, s.n / 20);
    return Math.round((wr * 0.2 + pf * 0.25 + dd * 0.2 + cons * 0.15 + wl * 0.2) * 100 * sample);
  }

  function balance(acc) {
    const a = db.accounts.find(x => x.id === acc);
    if (!a) return 0;
    return +a.start + db.trades.filter(t => t.account === acc).reduce((s, t) => s + t.pnl, 0);
  }

  // Prop guard: trailing end-of-day drawdown, daily loss, profit target, consistency.
  function guardStatus(acc) {
    const g = db.guard[acc];
    const a = db.accounts.find(x => x.id === acc);
    if (!g || !g.enabled || !a) return { state: 'off' };
    const list = accountTrades(acc);
    const s = stats(list);
    const maxDD = +g.maxDD || 0, daily = +g.dailyLoss || 0;
    const floorFor = peak => {
      let f = g.trailing ? peak - maxDD : +a.start - maxDD;
      if (g.trailing && g.lockAt && f > +g.lockAt) f = +g.lockAt;
      return f;
    };
    // Walk trades in order. The floor moves only at end of day; any trade-close balance at or
    // below the floor, or any day losing the daily limit, is a breach that stays on record.
    let bal = +a.start, peakEod = +a.start, floor = floorFor(peakEod), dayPnl = 0, day = null;
    const breaches = [];
    list.forEach(t => {
      if (t.date !== day) { if (day) { peakEod = Math.max(peakEod, bal); floor = floorFor(peakEod); } day = t.date; dayPnl = 0; }
      bal += t.pnl; dayPnl += t.pnl;
      if (maxDD && bal <= floor && !breaches.some(b => b.date === t.date && b.kind === 'dd')) breaches.push({ date: t.date, kind: 'dd', text: `Max drawdown hit on ${t.date}` });
      if (daily && dayPnl <= -daily && !breaches.some(b => b.date === t.date && b.kind === 'daily')) breaches.push({ date: t.date, kind: 'daily', text: `Daily loss limit hit on ${t.date}` });
    });
    const today = localISO();
    if (day && day !== today) { peakEod = Math.max(peakEod, bal); floor = floorFor(peakEod); }
    const todayPnl = s.byDay[today] || 0;
    const profit = bal - +a.start;
    const bestDay = Math.max(0, ...Object.values(s.byDay));
    const consPct = profit > 0 ? bestDay / profit * 100 : 0;
    const roomDD = maxDD ? bal - floor : Infinity;
    const roomDaily = daily ? daily + todayPnl : Infinity;
    let state = 'good';
    const warn = [];
    if (breaches.length) { state = 'bad'; warn.push(...breaches.map(b => b.text)); }
    else {
      if (maxDD && roomDD < maxDD * 0.3) { state = 'warn'; warn.push('Near max drawdown'); }
      if (g.dailyLoss && roomDaily < +g.dailyLoss * 0.3) { state = 'warn'; warn.push('Near daily loss limit'); }
      if (g.consistency && +g.consLimit && consPct > +g.consLimit) { state = 'warn'; warn.push('Consistency rule over limit'); }
    }
    return { state, bal, floor: maxDD ? floor : null, roomDD, todayPnl, roomDaily, profit, target: +g.target, consPct, warn, breaches, label: g.label || 'Guard' };
  }

  window.TM = {
    SYMBOLS, SPEC, load, save, uid, localISO, pnlOf, accountTrades, stats, score, balance, guardStatus,
    img, loadImages, putImage, deleteImages, clearImages, orphanImages, get db() { return db; }
  };
})();
