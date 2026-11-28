# IB-Quant-Pro

IB-Quant-Pro is an advanced TradingView Pine Script v5 strategy based on the concept of **Initial Balance (IB)**. It combines Market Profile theory with multi-factor confluence scoring, dynamic risk management, and an on-screen dashboard for real-time monitoring of market states.

The repo also includes **Tidemark**, a browser-based trading journal for reviewing the trades you take (see [journal/](journal/)).

## Project Structure

```
IB-Quant-Pro/
│
├── README.md             # Project overview & usage instructions
├── LICENSE               # MIT License
├── CHANGELOG.md          # Version tracking
│
├── docs/                 # Detailed documentation
│   ├── Strategy.md       # Strategy theory and market rationale
│   ├── Roadmap.md        # Feature ideas and optimization backlog
│   ├── Rules.md          # Formal entry, exit, risk, and scoring rules
│   └── Research.md       # Quantitative research & backtesting findings
│
├── src/                  # Pine Script source code
│   └── IB_Quant_Pro.pine # Main combined compilation strategy
│
├── journal/              # Tidemark trading journal (static web app)
│
├── screenshots/          # Backtest and dashboard screenshots
└── examples/             # Example chart templates and settings configs
```

## How to Use in TradingView

1. Open **TradingView** and go to the **Pine Editor** at the bottom of the screen.
2. Open the file [IB_Quant_Pro.pine](src/IB_Quant_Pro.pine).
3. Copy the entire contents of the file.
4. Paste it into the TradingView Pine Editor.
5. Click **Add to Chart**.
6. Open the strategy settings (gear icon) to configure:
   - Initial Balance session duration & times
   - Confluence threshold (Aggressive: 6, Conservative: 8)
   - Risk management options (risk percentage, stop loss multipliers)
   - Dashboard positioning and colors

## Trading journal (Tidemark)

Log each trade and review it afterwards. Open [journal/index.html](journal/index.html) in a browser; no install or server is needed. Details are in [journal/README.md](journal/README.md).
