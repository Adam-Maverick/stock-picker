# Stock Picker Pro - Technical Documentation

**Version:** 1.0  
**Last Updated:** December 24, 2024

---

## Table of Contents

1. [Overview](#overview)
2. [Architecture](#architecture)
3. [Data Sources](#data-sources)
4. [Technical Analysis](#technical-analysis)
5. [Fundamental Analysis](#fundamental-analysis)
6. [Scoring System](#scoring-system)
7. [Rating Recommendations](#rating-recommendations)
8. [Current Limitations](#current-limitations)

---

## Overview

**Stock Picker Pro** is a web-based Nasdaq 100 stock analysis tool that combines technical and fundamental analysis to generate actionable investment recommendations. The application:

- Fetches real-time stock data from the **Finnhub API**
- Performs **technical analysis** using price momentum indicators
- Conducts **fundamental analysis** on financial metrics
- Generates a **composite score** (0-100) for each stock
- Assigns a **rating** (Strong Buy → Strong Sell)
- Provides **"Why This Stock"** and **"Why Analysis Might Be Wrong"** insights

### Core Philosophy

The app follows a **dual-perspective approach**:
1. **Technical Analysis** (50% weight) - Price action, momentum, trend direction
2. **Fundamental Analysis** (50% weight) - Financial health, valuation, growth

This balanced approach helps identify stocks where both price action and business fundamentals align.

---

## Architecture

```mermaid
flowchart TB
    subgraph UI["User Interface"]
        A[index.html] --> B[main.css]
        A --> C[app.js]
    end
    
    subgraph Core["Core Modules"]
        C --> D[StockService]
        C --> E[TechnicalAnalysis]
        C --> F[FundamentalAnalysis]
        C --> G[StockScorer]
    end
    
    subgraph External["External Services"]
        D --> H[Finnhub API]
    end
    
    subgraph Analysis["Analysis Flow"]
        H --> D
        D --> E
        D --> F
        E --> G
        F --> G
        G --> I[Recommendation]
    end
```

### File Structure

| File | Purpose |
|------|---------|
| [index.html](file:///c:/User/Stock%20Picking%20App/index.html) | Main application UI, stock cards, modal details |
| [styles/main.css](file:///c:/User/Stock%20Picking%20App/styles/main.css) | Dark theme styling with glassmorphism effects |
| [scripts/app.js](file:///c:/User/Stock%20Picking%20App/scripts/app.js) | Core application logic, orchestrates all modules |
| [scripts/api/stockService.js](file:///c:/User/Stock%20Picking%20App/scripts/api/stockService.js) | Finnhub API integration, data fetching |
| [scripts/analysis/technical.js](file:///c:/User/Stock%20Picking%20App/scripts/analysis/technical.js) | Technical indicator analysis |
| [scripts/analysis/fundamental.js](file:///c:/User/Stock%20Picking%20App/scripts/analysis/fundamental.js) | Financial metrics analysis |
| [scripts/analysis/indicators.js](file:///c:/User/Stock%20Picking%20App/scripts/analysis/indicators.js) | Technical indicator calculations (RSI, MACD, etc.) |
| [scripts/scoring/stockScorer.js](file:///c:/User/Stock%20Picking%20App/scripts/scoring/stockScorer.js) | Combines analyses into recommendations |
| [scripts/notifications/alertService.js](file:///c:/User/Stock%20Picking%20App/scripts/notifications/alertService.js) | Browser notifications for opportunities |
| [config.js](file:///c:/User/Stock%20Picking%20App/config.js) / [config.local.js](file:///c:/User/Stock%20Picking%20App/config.local.js) | API key and configuration |

---

## Data Sources

### Finnhub API Endpoints Used

| Endpoint | Purpose | Free Tier |
|----------|---------|-----------|
| `/quote` | Real-time price, day change | ✅ Yes |
| `/stock/profile2` | Company name, sector, industry | ✅ Yes |
| `/stock/metric` | Financial metrics (P/E, margins, growth) | ✅ Yes |
| `/stock/candle` | Historical price data for technical indicators | ❌ No |

### Data Retrieved from API

#### From `/quote` Response
```json
{
  "c": 273.81,    // Current price
  "d": 1.45,      // Day change ($)
  "dp": 0.5324,   // Day change (%)
  "h": 275.43,    // Day high
  "l": 271.81,    // Day low
  "o": 271.81,    // Open price
  "pc": 272.36,   // Previous close
  "t": 1766601735 // Timestamp
}
```

#### From `/stock/metric` Response (Key Fields)
```javascript
{
  // Valuation
  peRatio: metrics.peTTM,                    // P/E Ratio (TTM)
  
  // Growth
  earningsGrowth: metrics.epsGrowthQuarterlyYoy,  // EPS Growth YoY %
  revenueGrowth: metrics.revenueGrowthQuarterlyYoy, // Revenue Growth YoY %
  
  // Profitability
  profitMargin: metrics.netProfitMarginTTM,   // Net Profit Margin %
  operatingMargin: metrics.operatingMarginTTM,
  grossMargin: metrics.grossMarginTTM,
  
  // Returns
  returnOnEquity: metrics.roeTTM,             // ROE %
  returnOnAssets: metrics.roaTTM,             // ROA %
  
  // Financial Health
  debtToEquity: metrics['totalDebt/totalEquityQuarterly'],
  currentRatio: metrics.currentRatioQuarterly,
  
  // Price Metrics
  fiftyTwoWeekHigh: metrics['52WeekHigh'],
  fiftyTwoWeekLow: metrics['52WeekLow'],
  beta: metrics.beta
}
```

### Data Processing Pipeline

```mermaid
flowchart LR
    A[Finnhub API] --> B[Raw Response]
    B --> C[StockService.parseMetrics]
    C --> D[Normalized Data]
    D --> E[TechnicalAnalysis]
    D --> F[FundamentalAnalysis]
    E --> G[Technical Score 0-50]
    F --> H[Fundamental Score 0-50]
    G --> I[StockScorer]
    H --> I
    I --> J[Final Recommendation]
```

---

## Technical Analysis

The technical analysis module evaluates price momentum and trend direction. Due to Finnhub free tier limitations, some indicators are **estimated** rather than precisely calculated.

### Indicators Analyzed

#### 1. RSI (Relative Strength Index)

**Purpose:** Measures momentum - identifies overbought/oversold conditions

**Calculation:**
- **Actual (with candle data):** 14-day average gains vs losses
- **Estimated (current mode):** Price position within 52-week range

```javascript
// Estimated RSI Formula
estimatedRSI = ((currentPrice - fiftyTwoWeekLow) / (fiftyTwoWeekHigh - fiftyTwoWeekLow)) * 100
```

**Scoring:**

| RSI Value | Score | Signal | Interpretation |
|-----------|-------|--------|----------------|
| ≤ 30 | 10 | Bullish | Oversold - buying opportunity |
| 31-40 | 7 | Slightly Bullish | Approaching oversold |
| 41-59 | 5 | Neutral | Normal range |
| 60-69 | 3 | Slightly Bearish | Approaching overbought |
| ≥ 70 | 0 | Bearish | Overbought - selling pressure |

---

#### 2. MACD (Moving Average Convergence Divergence)

**Purpose:** Identifies trend changes and momentum shifts

**Components:**
- **MACD Line:** Difference between 50-day and 200-day MA (estimated)
- **Signal Line:** Smoothed MACD (estimated at 90% of MACD)
- **Histogram:** MACD minus Signal Line

**Scoring:**

| Condition | Score | Signal |
|-----------|-------|--------|
| Bullish crossover (MACD crosses above Signal) | 10 | Bullish |
| MACD positive, histogram increasing | 8 | Bullish |
| MACD above signal line | 7 | Slightly Bullish |
| MACD below signal line | 3 | Slightly Bearish |
| MACD negative, histogram decreasing | 2 | Bearish |
| Bearish crossover (MACD crosses below Signal) | 0 | Bearish |

---

#### 3. Moving Averages (Golden Cross / Death Cross)

**Purpose:** Identifies long-term trend direction

**Components:**
- **50-day SMA:** Short-term trend (estimated from current price and 52-week midpoint)
- **200-day SMA:** Long-term trend (estimated as 52-week midpoint)

**Scoring:**

| Condition | Score | Signal | Pattern Name |
|-----------|-------|--------|--------------|
| Price > SMA50 > SMA200 | 10 | Bullish | Golden Cross |
| Price < SMA50 < SMA200 | 0 | Bearish | Death Cross |
| Price > SMA200, Price < SMA50 | 7 | Slightly Bullish | Pullback in uptrend |
| Price < SMA200, Price > SMA50 | 3 | Slightly Bearish | Rally in downtrend |

---

#### 4. Bollinger Bands

**Purpose:** Measures volatility and price extremes

**Components (Estimated):**
- **Upper Band:** 52-week high
- **Middle Band:** 52-week midpoint
- **Lower Band:** 52-week low

**%B Calculation:**
```javascript
percentB = ((price - lowerBand) / (upperBand - lowerBand)) * 100
```

**Scoring:**

| %B Value | Score | Signal | Interpretation |
|----------|-------|--------|----------------|
| < 20% | 10 | Bullish | Near 52-week low - potential bounce |
| 20-40% | 7 | Slightly Bullish | Lower range |
| 40-60% | 5 | Neutral | Middle range |
| 60-80% | 3 | Slightly Bearish | Upper range |
| > 80% | 0 | Bearish | Near 52-week high - potential pullback |

---

### Technical Score Summary

**Maximum Technical Score: 50 points**

| Indicator | Max Points | Weight |
|-----------|------------|--------|
| RSI | 10 | 20% |
| MACD | 10 | 20% |
| Moving Averages | 10 | 20% |
| Bollinger Bands | 10 | 20% |
| Additional factors | 10 | 20% |

---

## Fundamental Analysis

The fundamental analysis module evaluates financial health and valuation metrics using real data from Finnhub.

### Metrics Analyzed

#### 1. P/E Ratio (Price-to-Earnings)

**Purpose:** Measures valuation relative to earnings

**Sector-Adjusted Benchmarks:**

| Sector | Low (Undervalued) | Fair | High (Overvalued) |
|--------|-------------------|------|-------------------|
| Technology | < 20 | 20-30 | > 45 |
| Healthcare | < 15 | 15-25 | > 35 |
| Financial Services | < 10 | 10-15 | > 20 |
| Consumer Cyclical | < 15 | 15-22 | > 30 |
| Default | < 15 | 15-20 | > 30 |

**Scoring:**

| P/E Range | Score | Interpretation |
|-----------|-------|----------------|
| Below sector low | 10 | Potentially undervalued |
| Low to Fair | 7 | Reasonably valued |
| Fair to High | 4 | Premium valuation |
| Above High | 1 | Expensive - high expectations |
| ≤ 0 (losses) | 2 | Warning - negative earnings |

---

#### 2. Earnings Growth (EPS YoY)

**Purpose:** Measures profit growth trajectory

**Scoring:**

| EPS Growth | Score | Signal |
|------------|-------|--------|
| ≥ 25% | 10 | Exceptional growth |
| 15-25% | 8 | Strong growth |
| 5-15% | 6 | Moderate growth |
| 0-5% | 4 | Flat earnings |
| -10% to 0% | 2 | Slight decline |
| < -10% | 0 | Significant decline |

---

#### 3. Revenue Growth (YoY)

**Purpose:** Measures top-line business expansion

**Scoring:**

| Revenue Growth | Score | Signal |
|----------------|-------|--------|
| ≥ 20% | 10 | Exceptional |
| 10-20% | 8 | Strong |
| 5-10% | 6 | Moderate |
| 0-5% | 4 | Slow growth |
| -5% to 0% | 2 | Slight decline |
| < -5% | 0 | Contracting |

---

#### 4. Profit Margin (Net)

**Purpose:** Measures profitability efficiency

**Sector-Adjusted Scoring:**

| Sector | Excellent | Good | Fair | Poor |
|--------|-----------|------|------|------|
| Technology | > 25% | 15-25% | 5-15% | < 5% |
| Default | > 15% | 8-15% | 2-8% | < 2% |

**Score Range:** 0-10 based on margin relative to sector benchmark

---

#### 5. Debt-to-Equity Ratio (D/E)

**Purpose:** Measures financial leverage and risk

**Scoring:**

| D/E Ratio | Score | Signal | Interpretation |
|-----------|-------|--------|----------------|
| ≤ 0.3 | 10 | Bullish | Very low debt - strong balance sheet |
| 0.3-0.6 | 8 | Slightly Bullish | Conservative debt |
| 0.6-1.0 | 5 | Neutral | Moderate debt |
| 1.0-2.0 | 3 | Slightly Bearish | Elevated debt |
| > 2.0 | 0 | Bearish | High debt burden |

---

#### 6. Return on Equity (ROE)

**Purpose:** Measures how efficiently equity is used to generate profits

**Scoring:**

| ROE | Score | Signal |
|-----|-------|--------|
| ≥ 20% | 10 | Excellent efficiency |
| 15-20% | 8 | Strong returns |
| 10-15% | 6 | Good returns |
| 5-10% | 4 | Average returns |
| 0-5% | 2 | Below average |
| < 0% | 0 | Losing money |

---

### Fundamental Score Summary

**Maximum Fundamental Score: 50 points**

| Metric | Max Points | Weight |
|--------|------------|--------|
| P/E Ratio | 10 | 20% |
| Earnings Growth | 10 | 20% |
| Revenue Growth | 10 | 20% |
| Profit Margin | 10 | 20% |
| D/E Ratio | 5 | 10% |
| ROE | 5 | 10% |

---

## Scoring System

### Combined Score Calculation

```javascript
totalScore = technicalScore + fundamentalScore
```

- **Technical Score:** 0-50 points
- **Fundamental Score:** 0-50 points
- **Total Score:** 0-100 points

### Score Interpretation

| Total Score | Quality | Description |
|-------------|---------|-------------|
| 80-100 | Excellent | Both technical and fundamental analysis strongly positive |
| 65-79 | Good | Favorable conditions with minor concerns |
| 50-64 | Mixed | Conflicting signals - requires monitoring |
| 35-49 | Weak | Unfavorable conditions in multiple areas |
| 0-34 | Poor | Significant risks in both technical and fundamental |

---

## Rating Recommendations

The [StockScorer](file:///c:/User/Stock%20Picking%20App/scripts/scoring/stockScorer.js#5-192) class converts the total score into an actionable rating:

| Score Range | Rating | Color | Description |
|-------------|--------|-------|-------------|
| ≥ 80 | 🟢 **Strong Buy** | Green | Exceptional opportunity - strong technicals and fundamentals align |
| 65-79 | 🟢 **Buy** | Light Green | Favorable setup with positive indicators |
| 50-64 | 🟡 **Hold** | Yellow | Mixed signals - monitor for clearer direction |
| 35-49 | 🟠 **Sell** | Orange | Unfavorable conditions - consider reducing exposure |
| < 35 | 🔴 **Strong Sell** | Red | Significant risks identified - avoid or exit |

### Risk Disclosure Generation

For each recommendation, the system also generates:

1. **"Why This Stock"** - Bullish factors from both analyses
2. **"Why Analysis Might Be Wrong"** - Bearish factors plus:
   - Technical vs Fundamental divergence warnings
   - Macro risk disclaimers
   - Sector-specific risks
   - High valuation warnings
   - Momentum reversal risks
   - Past performance disclaimer

---

## Current Limitations

### API Restrictions (Finnhub Free Tier)

| Feature | Status | Impact |
|---------|--------|--------|
| Real-time prices | ✅ Working | Accurate current prices |
| Financial metrics | ✅ Working | Accurate fundamental data |
| Historical candles | ❌ Blocked | RSI/MACD are estimated |

### Technical Indicator Accuracy

| Indicator | Actual Data | Current Mode | Accuracy |
|-----------|-------------|--------------|----------|
| RSI | 14-day momentum | 52-week position | ~60-70% |
| MACD | 12/26 EMA difference | Estimated from MAs | Directional only |
| Bollinger Bands | 20-day rolling | 52-week range | Different timeframe |
| Moving Averages | Actual 50/200 day | Estimated | Approximate |

### Recommendations for Full Accuracy

To get precise technical indicators:

1. **Upgrade to Finnhub paid plan** - Includes `/stock/candle` endpoint
2. **Use Yahoo Finance fallback** - Free historical data
3. **Implement client-side caching** - Build up historical data over time

---

## Appendix: Quick Reference

### Score Weights Summary

| Category | Sub-Category | Max Points | % of Total |
|----------|--------------|------------|------------|
| **Technical** | | 50 | 50% |
| | RSI | 10 | 10% |
| | MACD | 10 | 10% |
| | Moving Averages | 10 | 10% |
| | Bollinger Bands | 10 | 10% |
| | Other | 10 | 10% |
| **Fundamental** | | 50 | 50% |
| | P/E Ratio | 10 | 10% |
| | EPS Growth | 10 | 10% |
| | Revenue Growth | 10 | 10% |
| | Profit Margin | 10 | 10% |
| | D/E Ratio | 5 | 5% |
| | ROE | 5 | 5% |

### Finnhub API Fields Mapping

```javascript
// stockService.js field mappings
{
  peRatio: metrics.peTTM,
  earningsGrowth: metrics.epsGrowthQuarterlyYoy / 100,
  revenueGrowth: metrics.revenueGrowthQuarterlyYoy / 100,
  profitMargin: metrics.netProfitMarginTTM / 100,
  debtToEquity: metrics['totalDebt/totalEquityQuarterly'],
  returnOnEquity: metrics.roeTTM / 100,
  fiftyTwoWeekHigh: metrics['52WeekHigh'],
  fiftyTwoWeekLow: metrics['52WeekLow']
}
```

---

*Documentation generated by Antigravity AI Assistant*
