/**
 * Fundamental Analysis Module
 * Analyzes company financials and generates value assessments
 */
class FundamentalAnalysis {
    /**
     * Analyze P/E Ratio
     * @param {number} peRatio - Price to Earnings ratio
     * @param {string} sector - Company sector for context
     * @returns {object} Score and analysis
     */
    static analyzePERatio(peRatio, sector = 'Technology') {
        // Input validation
        if (typeof peRatio !== 'number' || isNaN(peRatio)) {
            return { score: 5, signal: 'error', description: 'Invalid P/E ratio value', value: null };
        }

        // Sector-adjusted P/E benchmarks
        const sectorBenchmarks = {
            'Technology': { low: 20, fair: 30, high: 45 },
            'Healthcare': { low: 15, fair: 25, high: 35 },
            'Financial Services': { low: 10, fair: 15, high: 20 },
            'Consumer Cyclical': { low: 15, fair: 22, high: 30 },
            'default': { low: 15, fair: 20, high: 30 }
        };

        const benchmark = sectorBenchmarks[sector] || sectorBenchmarks['default'];

        let score = 5;
        let signal = 'neutral';
        let description = '';

        if (peRatio <= 0) {
            score = 2;
            signal = 'warning';
            description = 'Negative or zero P/E - company may have losses';
        } else if (peRatio < benchmark.low) {
            score = 10;
            signal = 'bullish';
            description = `P/E of ${peRatio.toFixed(1)} is below sector average - potentially undervalued`;
        } else if (peRatio < benchmark.fair) {
            score = 7;
            signal = 'slightly_bullish';
            description = `P/E of ${peRatio.toFixed(1)} is reasonably valued for ${sector}`;
        } else if (peRatio < benchmark.high) {
            score = 4;
            signal = 'neutral';
            description = `P/E of ${peRatio.toFixed(1)} indicates premium valuation`;
        } else {
            score = 1;
            signal = 'bearish';
            description = `P/E of ${peRatio.toFixed(1)} suggests expensive valuation - high expectations priced in`;
        }

        return { score, signal, description, value: peRatio };
    }

    /**
     * Analyze Earnings Growth
     * @param {number} epsGrowth - EPS growth rate (as decimal, e.g., 0.15 = 15%)
     * @returns {object} Score and analysis
     */
    static analyzeEarningsGrowth(epsGrowth) {
        const growthPercent = epsGrowth * 100;

        let score = 5;
        let signal = 'neutral';
        let description = '';

        if (growthPercent >= 25) {
            score = 10;
            signal = 'bullish';
            description = `Exceptional EPS growth of ${growthPercent.toFixed(1)}% YoY`;
        } else if (growthPercent >= 15) {
            score = 8;
            signal = 'bullish';
            description = `Strong EPS growth of ${growthPercent.toFixed(1)}% YoY`;
        } else if (growthPercent >= 5) {
            score = 6;
            signal = 'slightly_bullish';
            description = `Moderate EPS growth of ${growthPercent.toFixed(1)}% YoY`;
        } else if (growthPercent >= 0) {
            score = 4;
            signal = 'neutral';
            description = `Flat EPS growth of ${growthPercent.toFixed(1)}% YoY`;
        } else if (growthPercent >= -10) {
            score = 2;
            signal = 'slightly_bearish';
            description = `EPS declining ${Math.abs(growthPercent).toFixed(1)}% YoY`;
        } else {
            score = 0;
            signal = 'bearish';
            description = `Significant EPS decline of ${Math.abs(growthPercent).toFixed(1)}% YoY - concerning trend`;
        }

        return { score, signal, description, value: growthPercent };
    }

    /**
     * Analyze Revenue Growth
     * @param {number} revenueGrowth - Revenue growth rate (as decimal)
     * @returns {object} Score and analysis
     */
    static analyzeRevenueGrowth(revenueGrowth) {
        const growthPercent = revenueGrowth * 100;

        let score = 5;
        let signal = 'neutral';
        let description = '';

        if (growthPercent >= 20) {
            score = 10;
            signal = 'bullish';
            description = `Exceptional revenue growth of ${growthPercent.toFixed(1)}% YoY - strong demand`;
        } else if (growthPercent >= 10) {
            score = 8;
            signal = 'bullish';
            description = `Solid revenue growth of ${growthPercent.toFixed(1)}% YoY`;
        } else if (growthPercent >= 5) {
            score = 6;
            signal = 'slightly_bullish';
            description = `Moderate revenue growth of ${growthPercent.toFixed(1)}% YoY`;
        } else if (growthPercent >= 0) {
            score = 4;
            signal = 'neutral';
            description = `Revenue growth stagnant at ${growthPercent.toFixed(1)}% YoY`;
        } else {
            score = 1;
            signal = 'bearish';
            description = `Revenue declining ${Math.abs(growthPercent).toFixed(1)}% YoY - demand weakness`;
        }

        return { score, signal, description, value: growthPercent };
    }

    /**
     * Analyze Profit Margin
     * @param {number} profitMargin - Net profit margin (as decimal)
     * @param {string} sector - Company sector
     * @returns {object} Score and analysis
     */
    static analyzeProfitMargin(profitMargin, sector = 'Technology') {
        const marginPercent = profitMargin * 100;

        // Sector benchmarks for profit margins
        const sectorBenchmarks = {
            'Technology': { weak: 10, average: 20, strong: 30 },
            'Healthcare': { weak: 8, average: 15, strong: 25 },
            'Financial Services': { weak: 15, average: 25, strong: 35 },
            'default': { weak: 5, average: 12, strong: 20 }
        };

        const benchmark = sectorBenchmarks[sector] || sectorBenchmarks['default'];

        let score = 5;
        let signal = 'neutral';
        let description = '';

        if (marginPercent >= benchmark.strong) {
            score = 10;
            signal = 'bullish';
            description = `Excellent profit margin of ${marginPercent.toFixed(1)}% - strong pricing power`;
        } else if (marginPercent >= benchmark.average) {
            score = 7;
            signal = 'slightly_bullish';
            description = `Healthy profit margin of ${marginPercent.toFixed(1)}%`;
        } else if (marginPercent >= benchmark.weak) {
            score = 4;
            signal = 'neutral';
            description = `Average profit margin of ${marginPercent.toFixed(1)}%`;
        } else if (marginPercent > 0) {
            score = 2;
            signal = 'slightly_bearish';
            description = `Thin profit margin of ${marginPercent.toFixed(1)}% - limited pricing power`;
        } else {
            score = 0;
            signal = 'bearish';
            description = `Negative profit margin of ${marginPercent.toFixed(1)}% - unprofitable`;
        }

        return { score, signal, description, value: marginPercent };
    }

    /**
     * Analyze Debt to Equity ratio
     * @param {number} debtToEquity - D/E ratio
     * @returns {object} Score and analysis
     */
    static analyzeDebtToEquity(debtToEquity) {
        let score = 5;
        let signal = 'neutral';
        let description = '';

        if (debtToEquity <= 0.3) {
            score = 10;
            signal = 'bullish';
            description = `Very low debt (D/E: ${debtToEquity.toFixed(2)}) - strong balance sheet`;
        } else if (debtToEquity <= 0.6) {
            score = 8;
            signal = 'slightly_bullish';
            description = `Conservative debt levels (D/E: ${debtToEquity.toFixed(2)})`;
        } else if (debtToEquity <= 1.0) {
            score = 5;
            signal = 'neutral';
            description = `Moderate debt levels (D/E: ${debtToEquity.toFixed(2)})`;
        } else if (debtToEquity <= 2.0) {
            score = 3;
            signal = 'slightly_bearish';
            description = `Elevated debt (D/E: ${debtToEquity.toFixed(2)}) - interest rate sensitivity`;
        } else {
            score = 0;
            signal = 'bearish';
            description = `High debt burden (D/E: ${debtToEquity.toFixed(2)}) - financial risk`;
        }

        return { score, signal, description, value: debtToEquity };
    }

    /**
     * Analyze Return on Equity
     * @param {number} roe - Return on Equity (as decimal)
     * @returns {object} Score and analysis
     */
    static analyzeROE(roe) {
        const roePercent = roe * 100;

        let score = 5;
        let signal = 'neutral';
        let description = '';

        if (roePercent >= 25) {
            score = 10;
            signal = 'bullish';
            description = `Exceptional ROE of ${roePercent.toFixed(1)}% - highly efficient capital use`;
        } else if (roePercent >= 15) {
            score = 8;
            signal = 'bullish';
            description = `Strong ROE of ${roePercent.toFixed(1)}%`;
        } else if (roePercent >= 10) {
            score = 5;
            signal = 'neutral';
            description = `Average ROE of ${roePercent.toFixed(1)}%`;
        } else if (roePercent >= 0) {
            score = 2;
            signal = 'slightly_bearish';
            description = `Weak ROE of ${roePercent.toFixed(1)}% - inefficient capital allocation`;
        } else {
            score = 0;
            signal = 'bearish';
            description = `Negative ROE of ${roePercent.toFixed(1)}% - destroying shareholder value`;
        }

        return { score, signal, description, value: roePercent };
    }

    /**
     * Calculate comprehensive fundamental score
     * @param {object} data - Company fundamental data
     * @returns {object} Combined fundamental analysis
     */
    static calculateFundamentalScore(data) {
        const analyses = {
            peRatio: this.analyzePERatio(data.peRatio, data.sector),
            earningsGrowth: this.analyzeEarningsGrowth(data.earningsGrowth),
            revenueGrowth: this.analyzeRevenueGrowth(data.revenueGrowth),
            profitMargin: this.analyzeProfitMargin(data.profitMargin, data.sector),
            debtToEquity: this.analyzeDebtToEquity(data.debtToEquity),
            roe: this.analyzeROE(data.returnOnEquity)
        };

        // Weight the metrics
        const weights = {
            peRatio: 0.20,
            earningsGrowth: 0.25,
            revenueGrowth: 0.20,
            profitMargin: 0.15,
            debtToEquity: 0.10,
            roe: 0.10
        };

        let totalScore = 0;
        for (const [metric, analysis] of Object.entries(analyses)) {
            totalScore += analysis.score * weights[metric];
        }

        // Normalize to 0-50 scale (fundamental is half of total score)
        const normalizedScore = Math.round(totalScore * 5);

        // Compile bullish and bearish factors
        const bullishFactors = [];
        const bearishFactors = [];

        for (const [metric, analysis] of Object.entries(analyses)) {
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
window.FundamentalAnalysis = FundamentalAnalysis;

// Export for Node.js/testing
if (typeof module !== 'undefined' && module.exports) {
    module.exports = FundamentalAnalysis;
}
