# IB-Quant-Pro Strategy Theory & Market Rationale

## 1. What is the Initial Balance (IB)?

The **Initial Balance (IB)** is a concept originating from Market Profile theory, developed by J. Peter Steidlmayer in the 1980s. It represents the price range established during the first hour of the trading session (usually 09:30 AM to 10:30 AM EST for US Equities and Index Futures).

The first hour of trading is characterized by the highest volume, volatility, and institutional participation as market participants digest overnight news and execute large block orders. The high and low of this period serve as critical intraday support and resistance levels.

```
Price
  ^
  |        [Breakout Zone - Institutional Buying]
  | ---------------------------------------------------- High of IB ($IB_H$)
  |   |           |           |           |
  |   |           |           |           |  <-- Initial Balance Range
  |   |           |           |           |      (First 60 Minutes of Trading)
  | ---------------------------------------------------- Low of IB ($IB_L$)
  |        [Breakout Zone - Institutional Selling]
  +-----------------------------------------------------> Time
```

---

## 2. Market Rationale: Why the Strategy Works

The strategy is built on two core assumptions about market behavior:

1.  **Range Expansion (Trend Day)**: If price breaks out of the Initial Balance range with high volume, it indicates that other time frame (OTF) buyers or sellers are aggressively entering the market. This often leads to a sustained directional trend for the rest of the day.
2.  **Mean Reversion (Range Day)**: If price tests the boundaries of the IB on low volume or momentum and fails to sustain a breakout, it indicates that the market is range-bound. Market makers and retail traders will "fade" these boundaries, driving price back toward the midpoint (Point of Control / Value Area).

---

## 3. Core Structural Components

To build a robust quantitative strategy around these concepts, we break down the logic into eight functional modules:

### 1. Session Module (`Session.pine`)
Handles timezone conversion (EST), identifies the initial 60 minutes, locks the high and low boundaries, and determines execution time windows.

### 2. Liquidity Module (`Liquidity.pine`)
Tracks key support/resistance levels, including previous day's high/low (PDH/PDL), weekly levels, and identifies sweeps (liquidity grabs) where price briefly crosses a boundary to trigger stops before reversing.

### 3. Trend Module (`Trend.pine`)
Evaluates the directional bias on a Higher Time Frame (HTF) using a 200 EMA to avoid trading against the primary trend.

### 4. ATR Module (`ATR.pine`)
Uses Average True Range to measure current volatility, validate breakout candles, and set dynamic stop loss and take profit distances.

### 5. Volume Module (`Volume.pine`)
Checks volume relative to moving averages to ensure breakouts are supported by institutional volume rather than retail noise.

### 6. Scoring Module (`Scoring.pine`)
Calculates a live confluence score (0-10) based on trend, momentum, volume, volatility, and liquidity sweeps to filter out low-probability setups.

### 7. Dashboard Module (`Dashboard.pine`)
Draws an on-chart information panel display containing strategy status, current score, and daily performance stats.

### 8. Statistics Module (`Statistics.pine`)
Calculates win rate, profit factor, drawdown, and daily trade limits to enforce risk rules.
