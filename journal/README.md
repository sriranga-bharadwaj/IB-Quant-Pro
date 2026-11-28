# Tidemark: trading journal

A trading journal that runs entirely in your browser. There is no server, account or install: open `index.html`.

## Features

- **Log trades:**
  - symbol presets with contract point values for futures, forex, stocks and crypto
  - P&L calculated from prices, or entered directly
  - session, plan check, grade and notes
  - up to 8 chart screenshots per trade
- **Dashboard:**
  - balance, win rate, profit factor and average win/loss
  - P&L calendar with weekly totals and streaks
  - cumulative P&L, trade duration and best entry hours
  - per-symbol results and plain-language insights
- **Reports:** equity curve, daily P&L bars, and breakdowns by weekday, month, entry time, duration, session and grade.
- **Prop guard:**
  - daily loss limit
  - trailing end-of-day drawdown with lock
  - profit target and consistency rule, from editable presets
- **Tools:**
  - position sizer (from risk and stop)
  - CSV import from broker exports, with column matching, duplicate skipping and undo
  - CSV and JSON backup export, and restore
- **Several accounts:** for example evaluations and funded accounts.

## Your data

Everything stays in **this browser**:
- trades and notes in `localStorage`
- screenshots in IndexedDB

Nothing is uploaded. Clearing the browser's site data deletes the journal, so export a JSON backup from **Settings → Data** regularly.

## Files

| File | Purpose |
|---|---|
| `index.html` | Page layout |
| `styles.css` | Styling (dark theme, responsive) |
| `data.js` | Symbol specs, storage, statistics, prop-guard rules |
| `charts.js` | Small dependency-free SVG charts |
| `app.js` | Views and interactions |
