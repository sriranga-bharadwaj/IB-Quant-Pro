# IB-Quant-Pro Optimization & Ideas Backlog

This document captures hypotheses, potential feature enhancements, and optimization ideas for future versions of the IB-Quant-Pro strategy.

---

## 1. Dynamic IB Session Durations
*   **Hypothesis**: The standard 60-minute Initial Balance is optimal for US Equities, but a shorter 30-minute IB might yield higher profit factors for volatile indices (e.g., Nasdaq - NQ/QQQ) or crypto markets.
*   **Action Item**: Add a user-input configuration to toggle the IB duration between 30, 45, 60, and 120 minutes.

## 2. Session VWAP Integration
*   **Hypothesis**: Breakouts above $IB_H$ are significantly higher probability if the breakout candle is also trading above the session VWAP (Volume Weighted Average Price).
*   **Action Item**: Include VWAP positioning as an additional metric in `Trend.pine` and assign +1 point in the confluence score if price is aligned.

## 3. Machine Learning Filter (Pine Script v5 KNN/Lorentzian)
*   **Hypothesis**: Integrating a basic K-Nearest Neighbors (KNN) classifier or Lorentzian classification module to analyze current price features (RSI, CCI, Volatility, ROC) can filter out false breakouts more effectively than rigid static rules.
*   **Action Item**: Prototype a simple 3-feature KNN filter in `Scoring.pine` to act as an additional confirmational signal.

## 4. Multi-Timeframe (MTF) Liquidity Sweeps
*   **Hypothesis**: Sweeps of Higher Timeframe key levels (e.g., 4H or Daily swing points) provide stronger support/resistance than 15m levels.
*   **Action Item**: Query HTF highs/lows using Pine's `request.security` and plot them on the execution chart to check for confluence sweeps.

## 5. Automated Position Scaling (Grid / Scale In)
*   **Hypothesis**: Scaling into a breakout on a minor LTF pullback (e.g., retest of $IB_H$ or $IB_L$) reduces the average entry price and improves the overall risk-to-reward ratio.
*   **Action Item**: Implement limit-order scale-in entries rather than entering 100% size immediately on market close of the breakout candle.
