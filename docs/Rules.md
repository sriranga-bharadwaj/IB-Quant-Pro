# IB-Quant-Pro Strategy Rules & Specification

This document defines the formal rules, mathematical logic, and parameters for the **IB-Quant-Pro** trading strategy. It serves as the single source of truth for the Pine Script implementation.

---

## 1. Session Times & Phases

The strategy operates in three distinct intraday phases based on Eastern Standard Time (EST):

```
09:30 EST                  10:30 EST                                 15:30 EST       16:00 EST
   |                           |                                         |               |
   +----- IB Phase (60m) ------+---------- Trading Phase (5h) -----------+-- Close Only --+
   | (Establish High/Low range)| (Confluence checks & Trade execution)   | (No new trades|
   | (No trades allowed)       |                                         |  Auto-liquid) |
```

### Time Windows (Default Configurable)
*   **Initial Balance (IB) Session**: `0930-1030` (Monday - Friday).
*   **Core Trading Window**: `1030-1530` (No new entries are allowed after `15:30`).
*   **Intraday Auto-Liquidation**: `1555` (All open positions are market-closed to avoid overnight risk).

---

## 2. Market State & Core Indicators

### A. Initial Balance (IB) Range
*   **IB High ($IB_H$)**: The highest price recorded during the IB Session (`0930-1030`).
*   **IB Low ($IB_L$)**: The lowest price recorded during the IB Session (`0930-1030`).
*   **IB Range ($IB_R$)**: $IB_H - $IB_L$.
*   **IB Midpoint ($IB_M$)**: $(IB_H + IB_L) / 2$.

### B. Higher Time Frame (HTF) Trend
*   **HTF Filter**: 200-period Exponential Moving Average ($EMA_{200}$) computed on the **15-minute** time frame.
*   **Trend Bias**:
    *   **Bullish**: Current close > $EMA_{200}$ on 15m.
    *   **Bearish**: Current close < $EMA_{200}$ on 15m.

### C. Volatility & Liquidity Filters
*   **Average True Range (ATR)**: 14-period ATR on the execution time frame (typically 5-minute).
*   **Volume Filter**: 20-period Volume EMA ($V_{EMA}$). Current volume must exceed $1.2 \times V_{EMA}$ on the breakout candle to confirm institutional participation.

---

## 3. Confluence Scoring System

To filter out false breakouts (fades) and weak trends, every setup is evaluated against a 10-point scoring matrix. A minimum score of **6 points (Aggressive)** or **8 points (Conservative)** is required for entry.

| Factor | Condition | Points |
| :--- | :--- | :---: |
| **HTF Trend** | Price is on the correct side of the 15m $EMA_{200}$ | 2 |
| **Volume Confirmation** | Breakout candle volume > $1.2 \times V_{EMA}$ | 2 |
| **Momentum Alignment** | 5m RSI is in the direction of trade (RSI > 50 for Long, RSI < 50 for Short) | 2 |
| **Liquidity Sweep** | Price swept previous day's high/low before the breakout | 2 |
| **ATR Expansion** | Breakout candle range > $1.5 \times ATR_{14}$ | 1 |
| **LTF Trend Alignment** | 5m $EMA_{9}$ > $EMA_{21}$ (Long) or $EMA_{9}$ < $EMA_{21}$ (Short) | 1 |
| **Total Maximum Points** | | **10** |

---

## 4. Entry Rules

Trades are executed on the **5-minute** chart using two primary setups:

### Setup A: IB Breakout (IBB)
*   **Long Setup**:
    1.  A 5-minute candle closes *above* $IB_H$.
    2.  Confluence Score is $\ge$ Entry Threshold (Default: 6).
    3.  Current time is between `10:30` and `15:30`.
*   **Short Setup**:
    1.  A 5-minute candle closes *below* $IB_L$.
    2.  Confluence Score is $\ge$ Entry Threshold (Default: 6).
    3.  Current time is between `10:30` and `15:30`.

### Setup B: IB Reversal / Fade (IBF)
*   **Long Setup (Sweep & Reversal)**:
    1.  Price dips below $IB_L$ but fails to close below it, or closes below and immediately recovers above $IB_L$ on the next bar.
    2.  RSI indicates bullish divergence or sweeps oversold (< 30) and recovers.
    3.  Confluence Score is $\ge$ Entry Threshold.
*   **Short Setup (Sweep & Reversal)**:
    1.  Price spikes above $IB_H$ but fails to close above it, or closes above and immediately recovers below $IB_H$ on the next bar.
    2.  RSI indicates bearish divergence or sweeps overbought (> 70) and recovers.
    3.  Confluence Score is $\ge$ Entry Threshold.

---

## 5. Exit & Risk Management Rules

### A. Position Sizing
*   **Account Risk per Trade**: 1.0% of current account equity.
*   **Formula**:
    $$\text{Position Size (Units)} = \frac{\text{Account Equity} \times \text{Risk \%}}{\text{Stop Loss Distance (Ticks/Points)} \times \text{Tick Value}}$$

### B. Stop Loss (SL) Placement
*   **Breakout Trade (IBB)**:
    *   *Long*: Placed at $IB_M$ (Midpoint) or $1.5 \times ATR_{14}$ below the entry price, whichever is closer.
    *   *Short*: Placed at $IB_M$ or $1.5 \times ATR_{14}$ above the entry price, whichever is closer.
*   **Reversal Trade (IBF)**:
    *   *Long*: Placed just below the local swing low of the sweep tail (buffer of 1 tick).
    *   *Short*: Placed just above the local swing high of the sweep tail (buffer of 1 tick).

### C. Take Profit (TP) Targets
*   **TP1 (Partial Exit - 50%)**:
    *   $1.0 \times$ IB Range ($IB_R$) distance from entry, or $1.5 \times$ Stop Loss distance.
    *   Once TP1 is hit, stop loss on the remaining position is trailed to **Breakeven (BE)**.
*   **TP2 (Runner - 50%)**:
    *   $2.0 \times$ IB Range ($IB_R$) distance from entry, or trailing exit via the 5m $EMA_{21}$ (close across the EMA exits the runner).

### D. System Safety Limits
*   **Daily Max Loss Limit**: If account equity drops by 3.0% on a single day, the strategy disables trading for the rest of the session.
*   **Max Intraday Trades**: 3 trades per day.

---

## 6. Dashboard Metrics & Statistics

The strategy compiles and renders an on-screen dashboard (located in the top-right corner of the chart) containing:

1.  **Session Info**:
    *   *Current Phase*: `Initial Balance` / `Trading` / `Close Only`
    *   *IB Range*: High, Low, and total points/ticks.
2.  **Confluence Scorecard**:
    *   Live Confluence Score (0-10) with color-coded signal:
        *   🔴 **0 - 5**: No Trade / Neutral
        *   🟡 **6 - 7**: Aggressive Entry Valid
        *   🟢 **8 - 10**: High-Confluence Entry Valid
3.  **Performance Metrics (Intraday & Historical)**:
    *   *Net Profit*: Total gain/loss in Currency and %.
    *   *Win Rate*: Total winning trades / Total trades.
    *   *Profit Factor*: Gross profits / Gross losses.
    *   *Trade Count*: Number of trades executed today / Max allowed.
    *   *Drawdown*: Current drawdown from equity peak.
