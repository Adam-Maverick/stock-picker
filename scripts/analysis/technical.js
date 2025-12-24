/**
 * Technical Analysis Module
 * Calculates technical indicators and generates signals
 */
class TechnicalAnalysis {
    /**
     * Calculate RSI signal score
     * @param {number} rsi - Current RSI value
     * @returns {object} Score and signal details
     */
    static analyzeRSI(rsi) {
        // Input validation
        if (typeof rsi !== 'number' || isNaN(rsi)) {
            return { score: 5, signal: 'error', description: 'Invalid RSI value', value: null };
        }

        let score = 0;
        let signal = 'neutral';
        let description = '';

        if (rsi <= 30) {
            score = 10;
            signal = 'bullish';
            description = `RSI at ${rsi.toFixed(1)} indicates oversold conditions - potential buying opportunity`;
        } else if (rsi <= 40) {
            score = 7;
            signal = 'slightly_bullish';
            description = `RSI at ${rsi.toFixed(1)} approaching oversold territory`;
        } else if (rsi >= 70) {
            score = 0;
            signal = 'bearish';
            description = `RSI at ${rsi.toFixed(1)} indicates overbought conditions - potential selling pressure`;
        } else if (rsi >= 60) {
            score = 3;
            signal = 'slightly_bearish';
            description = `RSI at ${rsi.toFixed(1)} approaching overbought territory`;
        } else {
            score = 5;
            signal = 'neutral';
            description = `RSI at ${rsi.toFixed(1)} in neutral zone`;
        }

        return { score, signal, description, value: rsi };
    }

    /**
     * Analyze MACD crossover signals
     * @param {array} macdData - Array of MACD values
     * @returns {object} Score and signal details
     */
    static analyzeMACD(macdData) {
        if (!macdData || macdData.length < 2) {
            return { score: 5, signal: 'neutral', description: 'Insufficient MACD data' };
        }

        const current = macdData[0];
        const previous = macdData[1];

        let score = 5;
        let signal = 'neutral';
        let description = '';

        // Bullish crossover: MACD crosses above signal line
        if (current.macd > current.signal && previous.macd <= previous.signal) {
            score = 10;
            signal = 'bullish';
            description = 'MACD bullish crossover detected - momentum turning positive';
        }
        // Bearish crossover: MACD crosses below signal line
        else if (current.macd < current.signal && previous.macd >= previous.signal) {
            score = 0;
            signal = 'bearish';
            description = 'MACD bearish crossover detected - momentum turning negative';
        }
        // Strong bullish: MACD and histogram positive and increasing
        else if (current.macd > 0 && current.histogram > previous.histogram) {
            score = 8;
            signal = 'bullish';
            description = 'MACD positive with increasing momentum';
        }
        // Strong bearish: MACD and histogram negative and decreasing
        else if (current.macd < 0 && current.histogram < previous.histogram) {
            score = 2;
            signal = 'bearish';
            description = 'MACD negative with decreasing momentum';
        }
        else if (current.macd > current.signal) {
            score = 7;
            signal = 'slightly_bullish';
            description = 'MACD above signal line - bullish momentum';
        }
        else {
            score = 3;
            signal = 'slightly_bearish';
            description = 'MACD below signal line - bearish momentum';
        }

        return {
            score,
            signal,
            description,
            value: { macd: current.macd, signal: current.signal, histogram: current.histogram }
        };
    }

    /**
     * Analyze Moving Average trends
     * @param {number} price - Current price
     * @param {number} sma50 - 50-day SMA
     * @param {number} sma200 - 200-day SMA
     * @returns {object} Score and signal details
     */
    static analyzeMovingAverages(price, sma50, sma200) {
        let score = 5;
        let signal = 'neutral';
        let description = '';
        const signals = [];

        // Price vs moving averages
        const aboveSMA50 = price > sma50;
        const aboveSMA200 = price > sma200;

        // Golden cross / Death cross
        const goldenCross = sma50 > sma200;

        if (aboveSMA50 && aboveSMA200 && goldenCross) {
            score = 10;
            signal = 'bullish';
            signals.push('Price above both 50 & 200-day SMA');
            signals.push('Golden Cross pattern (50 SMA > 200 SMA)');
        } else if (!aboveSMA50 && !aboveSMA200 && !goldenCross) {
            score = 0;
            signal = 'bearish';
            signals.push('Price below both 50 & 200-day SMA');
            signals.push('Death Cross pattern (50 SMA < 200 SMA)');
        } else if (aboveSMA200) {
            score = 7;
            signal = 'slightly_bullish';
            signals.push('Price above 200-day SMA (long-term uptrend)');
            if (!aboveSMA50) signals.push('Short-term pullback below 50-day SMA');
        } else {
            score = 3;
            signal = 'slightly_bearish';
            signals.push('Price below 200-day SMA (long-term downtrend)');
        }

        description = signals.join('; ');

        return {
            score,
            signal,
            description,
            value: { price, sma50, sma200, aboveSMA50, aboveSMA200, goldenCross }
        };
    }

    /**
     * Analyze Bollinger Bands position
     * @param {number} price - Current price
     * @param {object} bands - Bollinger bands {upper, middle, lower}
     * @returns {object} Score and signal details
     */
    static analyzeBollingerBands(price, bands) {
        if (!bands) {
            return { score: 5, signal: 'neutral', description: 'No Bollinger Bands data' };
        }

        const { upper, middle, lower } = bands;

        // Guard against division by zero
        if (middle === 0 || upper === lower) {
            return { score: 5, signal: 'neutral', description: 'Insufficient Bollinger Bands data' };
        }

        const bandwidth = ((upper - lower) / middle) * 100;
        const percentB = ((price - lower) / (upper - lower)) * 100;

        let score = 5;
        let signal = 'neutral';
        let description = '';

        if (price <= lower) {
            score = 9;
            signal = 'bullish';
            description = `Price at lower Bollinger Band - potential bounce opportunity (%%B: ${percentB.toFixed(1)}%)`;
        } else if (price >= upper) {
            score = 1;
            signal = 'bearish';
            description = `Price at upper Bollinger Band - potential resistance (%%B: ${percentB.toFixed(1)}%)`;
        } else if (percentB < 30) {
            score = 7;
            signal = 'slightly_bullish';
            description = `Price in lower band region (%%B: ${percentB.toFixed(1)}%)`;
        } else if (percentB > 70) {
            score = 3;
            signal = 'slightly_bearish';
            description = `Price in upper band region (%%B: ${percentB.toFixed(1)}%)`;
        } else {
            description = `Price in middle of bands (%%B: ${percentB.toFixed(1)}%)`;
        }

        // Add volatility context
        if (bandwidth < 10) {
            description += ' - Low volatility, potential breakout ahead';
        } else if (bandwidth > 30) {
            description += ' - High volatility environment';
        }

        return { score, signal, description, value: { percentB, bandwidth } };
    }

    /**
     * Calculate comprehensive technical score
     * @param {object} data - All technical data
     * @returns {object} Combined technical analysis
     */
    static calculateTechnicalScore(data) {
        const analyses = {
            rsi: this.analyzeRSI(data.rsi),
            macd: this.analyzeMACD(data.macdData),
            movingAverages: this.analyzeMovingAverages(data.price, data.sma50, data.sma200),
            bollingerBands: this.analyzeBollingerBands(data.price, data.bollingerBands)
        };

        // Weight the indicators
        const weights = {
            rsi: 0.25,
            macd: 0.30,
            movingAverages: 0.30,
            bollingerBands: 0.15
        };

        let totalScore = 0;
        for (const [indicator, analysis] of Object.entries(analyses)) {
            totalScore += analysis.score * weights[indicator];
        }

        // Normalize to 0-50 scale (technical is half of total score)
        const normalizedScore = Math.round(totalScore * 5);

        // Compile bullish and bearish factors
        const bullishFactors = [];
        const bearishFactors = [];

        for (const [indicator, analysis] of Object.entries(analyses)) {
            if (analysis.signal.includes('bullish') && analysis.description) {
                bullishFactors.push(analysis.description);
            } else if (analysis.signal.includes('bearish') && analysis.description) {
                bearishFactors.push(analysis.description);
            }
        }

        return {
            score: normalizedScore,
            maxScore: 50,
            analyses,
            bullishFactors,
            bearishFactors
        };
    }
}

// Export for browser
window.TechnicalAnalysis = TechnicalAnalysis;

// Export for Node.js/testing
if (typeof module !== 'undefined' && module.exports) {
    module.exports = TechnicalAnalysis;
}
