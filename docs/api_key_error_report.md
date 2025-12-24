# Invalid API Key Error - Root Cause Analysis Report

**Date:** December 24, 2024  
**Application:** Stock Picker Pro  
**Issue:** "Invalid API key. Please check your Finnhub API key." errors when scanning markets

---

## Executive Summary

The "Invalid API Key" error was caused by **two separate issues** working together:

1. **Configuration Loading Bug** - JavaScript [const](file:///c:/User/Stock%20Picking%20App/scripts/app.js#6-16) redeclaration error prevented the API key from loading
2. **Finnhub API Tier Limitation** - The `/stock/candle` endpoint is restricted on the free tier

The first issue was a code bug; the second is a Finnhub subscription limitation.

---

## Issue #1: Configuration Loading Bug

### Symptoms
- API key appeared empty in browser (`window.CONFIG.FINNHUB_API_KEY = ""`)
- `USE_DEMO_MODE` was `true` even though [config.local.js](file:///c:/User/Stock%20Picking%20App/config.local.js) set it to `false`
- Console showed no visible error (silent failure due to script error handling)

### Root Cause

The [index.html](file:///c:/User/Stock%20Picking%20App/index.html) was loading both configuration files:

```html
<!-- Original (broken) approach -->
<script src="config.js"></script>
<script src="config.local.js"></script>
```

Both files used `const CONFIG = {...}` to define the configuration object:

```javascript
// config.js
const CONFIG = {
    FINNHUB_API_KEY: '',
    USE_DEMO_MODE: true,
    ALERT_THRESHOLD: 65
};
window.CONFIG = CONFIG;

// config.local.js  
const CONFIG = {
    FINNHUB_API_KEY: 'd562n4hr01qu3qo81cu0d562n4hr01qu3qo81cug',
    USE_DEMO_MODE: false,
    ALERT_THRESHOLD: 65
};
window.CONFIG = CONFIG;
```

**The Problem:** In JavaScript, you cannot redeclare a [const](file:///c:/User/Stock%20Picking%20App/scripts/app.js#6-16) variable in the same scope. When [config.local.js](file:///c:/User/Stock%20Picking%20App/config.local.js) tried to declare `const CONFIG` again, it caused:

```
SyntaxError: Identifier 'CONFIG' has already been declared
```

This error **silently prevented** [config.local.js](file:///c:/User/Stock%20Picking%20App/config.local.js) from executing at all, leaving the empty default values from [config.js](file:///c:/User/Stock%20Picking%20App/config.js) in place.

### The Fix

Changed [index.html](file:///c:/User/Stock%20Picking%20App/index.html) to use a **fallback pattern** - try loading [config.local.js](file:///c:/User/Stock%20Picking%20App/config.local.js) first, fall back to [config.js](file:///c:/User/Stock%20Picking%20App/config.js) only if not found:

```html
<!-- Fixed approach -->
<script src="config.local.js" onerror="
    console.log('config.local.js not found, loading default config...');
    var s = document.createElement('script');
    s.src = 'config.js';
    document.head.appendChild(s);
"></script>
```

Also updated [config.js](file:///c:/User/Stock%20Picking%20App/config.js) to use `window.CONFIG` directly instead of [const](file:///c:/User/Stock%20Picking%20App/scripts/app.js#6-16):

```javascript
// config.js (fixed)
window.CONFIG = {
    FINNHUB_API_KEY: '',
    USE_DEMO_MODE: true,
    ALERT_THRESHOLD: 65
};
```

### Files Modified
- [index.html](file:///c:/User/Stock%20Picking%20App/index.html) - Lines 115-121
- [config.js](file:///c:/User/Stock%20Picking%20App/config.js) - Line 12

---

## Issue #2: Finnhub API Tier Limitation

### Symptoms
After fixing the config loading, the API key was correctly loaded, but requests still returned `403 Forbidden`:

```
GET https://finnhub.io/api/v1/stock/candle?symbol=AAPL&resolution=D&from=...&token=... 
→ 403 Forbidden
```

### Root Cause

The Finnhub **free tier** does not have access to the `/stock/candle` (historical price data) endpoint for US stocks. This is a subscription limitation, not an API key issue.

| Endpoint | Free Tier Access | Error |
|----------|------------------|-------|
| `/quote` | ✅ Yes | Works |
| `/stock/profile2` | ✅ Yes | Works |
| `/stock/metric` | ✅ Yes | Works |
| `/stock/candle` | ❌ No | 403 Forbidden |

The app was using the candle endpoint to calculate technical indicators (RSI, MACD, Bollinger Bands) which require historical price data.

### The Fix

Modified [app.js](file:///c:/User/Stock%20Picking%20App/scripts/app.js) to work without candle data:

1. Replaced [getCandles()](file:///c:/User/Stock%20Picking%20App/scripts/api/stockService.js#89-128) call with [getQuote()](file:///c:/User/Stock%20Picking%20App/scripts/api/stockService.js#54-88) (which works on free tier)
2. Estimate technical indicators using available data:
   - **RSI**: Derived from price position in 52-week range
   - **MACD**: Approximated using 50-day vs 200-day MA relationship
   - **Bollinger Bands**: Mapped to 52-week high/low range

### Files Modified
- [app.js](file:///c:/User/Stock%20Picking%20App/scripts/app.js) - Lines 198-257

---

## Timeline of Investigation

| Step | Finding | Action |
|------|---------|--------|
| 1 | API key in [config.local.js](file:///c:/User/Stock%20Picking%20App/config.local.js) appeared correct | Verified key length (40 chars) |
| 2 | Browser showed `window.CONFIG.FINNHUB_API_KEY = ""` | Identified config not loading |
| 3 | Discovered [const](file:///c:/User/Stock%20Picking%20App/scripts/app.js#6-16) redeclaration error | Fixed config loading order |
| 4 | API key loaded, but still getting 403 | Tested individual endpoints |
| 5 | `/quote` works, `/candle` returns 403 | Identified tier limitation |
| 6 | Modified app to use quote-only mode | Removed candle dependency |

---

## Prevention Strategies

### 1. Configuration Best Practices

```javascript
// ❌ DON'T: Use const for overridable config
const CONFIG = { ... };

// ✅ DO: Use window object for global config
window.CONFIG = { ... };

// ✅ BETTER: Check if already defined before setting
window.CONFIG = window.CONFIG || { ... };
```

### 2. Error Handling for Scripts

```html
<!-- Add onerror handlers to detect loading failures -->
<script src="config.local.js" onerror="loadFallbackConfig()"></script>
```

### 3. API Key Validation on Startup

Add validation in your app initialization:

```javascript
async function validateApiKey() {
    try {
        const response = await fetch(
            `https://finnhub.io/api/v1/quote?symbol=AAPL&token=${CONFIG.FINNHUB_API_KEY}`
        );
        if (response.status === 401 || response.status === 403) {
            console.error('API key invalid or endpoint restricted');
            return false;
        }
        return true;
    } catch (e) {
        return false;
    }
}
```

### 4. Graceful Degradation for API Limitations

Design the app to work with reduced functionality when certain endpoints are unavailable:

```javascript
// Try candle data first, fall back to quote-only analysis
try {
    const candles = await stockService.getCandles(symbol);
    // Full technical analysis
} catch (e) {
    if (e.status === 403) {
        // Fallback to simplified analysis
        const quote = await stockService.getQuote(symbol);
        // Estimated technical analysis
    }
}
```

---

## Current App Limitations

Due to the Finnhub free tier restrictions, the app now operates in **"Quote-Only Mode"**:

| Feature | Status | Notes |
|---------|--------|-------|
| Real-time prices | ✅ Full | From `/quote` endpoint |
| Company info | ✅ Full | From `/stock/profile2` endpoint |
| Fundamental analysis | ✅ Full | From `/stock/metric` endpoint |
| RSI | ⚠️ Estimated | Based on 52-week price position |
| MACD | ⚠️ Estimated | Based on estimated MA relationship |
| Bollinger Bands | ⚠️ Estimated | Mapped to 52-week range |
| Death/Golden Cross | ⚠️ Estimated | Based on estimated MAs |

To get accurate technical indicators, upgrade to Finnhub's paid tier which includes historical candle data.

---

## Appendix: Key Commits

### Config Loading Fix
```diff
<!-- index.html -->
- <script src="config.js"></script>
- <script src="config.local.js"></script>
+ <script src="config.local.js" onerror="
+     console.log('config.local.js not found, loading default config...');
+     var s = document.createElement('script');
+     s.src = 'config.js';
+     document.head.appendChild(s);
+ "></script>
```

### Quote-Only Mode
```diff
<!-- app.js -->
- const [candles, profile, financials] = await Promise.all([
-     this.stockService.getCandles(stock.symbol, 200),
+ const [quote, profile, financials] = await Promise.all([
+     this.stockService.getQuote(stock.symbol),
      this.stockService.getProfile(stock.symbol),
      this.stockService.getBasicFinancials(stock.symbol)
  ]);
```

---

*Report generated by Antigravity AI Assistant*
