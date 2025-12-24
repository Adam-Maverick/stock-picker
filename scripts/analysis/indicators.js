/**
 * Technical Indicators - Client-side Calculation
 * Computes RSI, MACD, Bollinger Bands, and SMAs from price data
 */
class TechnicalIndicators {

    /**
     * Calculate Simple Moving Average (SMA)
     * @param {number[]} prices - Array of closing prices (oldest to newest)
     * @param {number} period - Number of periods
     * @returns {number} - SMA value
     */
    static calculateSMA(prices, period) {
        if (prices.length < period) return null;

        const slice = prices.slice(-period);
        const sum = slice.reduce((acc, val) => acc + val, 0);
        return sum / period;
    }

    /**
     * Calculate Exponential Moving Average (EMA)
     * @param {number[]} prices - Array of closing prices (oldest to newest)
     * @param {number} period - Number of periods
     * @returns {number} - EMA value
     */
    static calculateEMA(prices, period) {
        if (prices.length < period) return null;

        const k = 2 / (period + 1); // Smoothing factor

        // Start with SMA for the first EMA value
        let ema = prices.slice(0, period).reduce((a, b) => a + b, 0) / period;

        // Calculate EMA for subsequent prices
        for (let i = period; i < prices.length; i++) {
            ema = prices[i] * k + ema * (1 - k);
        }

        return ema;
    }

    /**
     * Calculate Relative Strength Index (RSI)
     * @param {number[]} prices - Array of closing prices (oldest to newest)
     * @param {number} period - RSI period (default 14)
     * @returns {number} - RSI value (0-100)
     */
    static calculateRSI(prices, period = 14) {
        if (prices.length < period + 1) return 50; // Neutral if not enough data

        // Calculate price changes
        const changes = [];
        for (let i = 1; i < prices.length; i++) {
            changes.push(prices[i] - prices[i - 1]);
        }

        // Separate gains and losses
        const gains = changes.map(c => c > 0 ? c : 0);
        const losses = changes.map(c => c < 0 ? Math.abs(c) : 0);

        // Calculate initial averages using SMA
        let avgGain = gains.slice(0, period).reduce((a, b) => a + b, 0) / period;
        let avgLoss = losses.slice(0, period).reduce((a, b) => a + b, 0) / period;

        // Calculate smoothed averages (Wilder's smoothing)
        for (let i = period; i < gains.length; i++) {
            avgGain = (avgGain * (period - 1) + gains[i]) / period;
            avgLoss = (avgLoss * (period - 1) + losses[i]) / period;
        }

        // Calculate RSI
        if (avgLoss === 0) return 100; // No losses = maximum RSI

        const rs = avgGain / avgLoss;
        const rsi = 100 - (100 / (1 + rs));

        return Math.round(rsi * 100) / 100; // Round to 2 decimals
    }

    /**
     * Calculate MACD (Moving Average Convergence Divergence)
     * @param {number[]} prices - Array of closing prices (oldest to newest)
     * @param {number} fastPeriod - Fast EMA period (default 12)
     * @param {number} slowPeriod - Slow EMA period (default 26)
     * @param {number} signalPeriod - Signal line period (default 9)
     * @returns {object} - { macd, signal, histogram }
     */
    static calculateMACD(prices, fastPeriod = 12, slowPeriod = 26, signalPeriod = 9) {
        if (prices.length < slowPeriod + signalPeriod) {
            return { macd: 0, signal: 0, histogram: 0 };
        }

        // Calculate MACD line for each point to build signal line
        const macdValues = [];

        for (let i = slowPeriod; i <= prices.length; i++) {
            const slice = prices.slice(0, i);
            const fastEMA = this.calculateEMA(slice, fastPeriod);
            const slowEMA = this.calculateEMA(slice, slowPeriod);
            macdValues.push(fastEMA - slowEMA);
        }

        // Current MACD line value
        const macd = macdValues[macdValues.length - 1];

        // Signal line is EMA of MACD values
        const signal = this.calculateEMA(macdValues, signalPeriod);

        // Histogram
        const histogram = macd - signal;

        return {
            macd: Math.round(macd * 1000) / 1000,
            signal: Math.round(signal * 1000) / 1000,
            histogram: Math.round(histogram * 1000) / 1000
        };
    }

    /**
     * Calculate Bollinger Bands
     * @param {number[]} prices - Array of closing prices (oldest to newest)
     * @param {number} period - SMA period (default 20)
     * @param {number} stdDevMultiplier - Standard deviation multiplier (default 2)
     * @returns {object} - { upper, middle, lower }
     */
    static calculateBollingerBands(prices, period = 20, stdDevMultiplier = 2) {
        if (prices.length < period) {
            return { upper: 0, middle: 0, lower: 0 };
        }

        const slice = prices.slice(-period);

        // Middle band = SMA
        const middle = slice.reduce((a, b) => a + b, 0) / period;

        // Calculate standard deviation
        const squaredDiffs = slice.map(price => Math.pow(price - middle, 2));
        const avgSquaredDiff = squaredDiffs.reduce((a, b) => a + b, 0) / period;
        const stdDev = Math.sqrt(avgSquaredDiff);

        // Upper and lower bands
        const upper = middle + (stdDevMultiplier * stdDev);
        const lower = middle - (stdDevMultiplier * stdDev);

        return {
            upper: Math.round(upper * 100) / 100,
            middle: Math.round(middle * 100) / 100,
            lower: Math.round(lower * 100) / 100
        };
    }

    /**
     * Calculate all indicators from candle data
     * @param {object[]} candles - Array of { close, high, low, open, volume }
     * @returns {object} - All calculated indicators
     */
    static calculateAll(candles) {
        const closePrices = candles.map(c => c.close);

        return {
            rsi: this.calculateRSI(closePrices),
            macd: this.calculateMACD(closePrices),
            bollingerBands: this.calculateBollingerBands(closePrices),
            sma50: this.calculateSMA(closePrices, 50),
            sma200: this.calculateSMA(closePrices, 200),
            currentPrice: closePrices[closePrices.length - 1]
        };
    }
}

// Expose to global scope
window.TechnicalIndicators = TechnicalIndicators;
