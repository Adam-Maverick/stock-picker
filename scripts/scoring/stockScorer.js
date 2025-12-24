/**
 * Stock Scoring Engine
 * Combines technical and fundamental analysis into actionable recommendations
 */
class StockScorer {
    /**
     * Generate complete stock analysis with recommendation
     * @param {object} technicalResult - Technical analysis result
     * @param {object} fundamentalResult - Fundamental analysis result
     * @param {object} stockInfo - Basic stock information
     * @returns {object} Complete recommendation
     */
    static generateRecommendation(technicalResult, fundamentalResult, stockInfo) {
        const totalScore = technicalResult.score + fundamentalResult.score;
        const maxScore = technicalResult.maxScore + fundamentalResult.maxScore;

        // Determine recommendation rating
        const rating = this.getRating(totalScore);

        // Compile all bullish factors (why this stock)
        const bullishFactors = [
            ...technicalResult.bullishFactors,
            ...fundamentalResult.bullishFactors
        ];

        // Compile all bearish factors (why analysis might be wrong)
        const bearishFactors = [
            ...technicalResult.bearishFactors,
            ...fundamentalResult.bearishFactors
        ];

        // Add macro and analytical risks
        const analyticalRisks = this.generateAnalyticalRisks(
            technicalResult,
            fundamentalResult,
            stockInfo
        );

        return {
            symbol: stockInfo.symbol,
            name: stockInfo.name,
            sector: stockInfo.sector,
            price: stockInfo.price,
            scores: {
                total: totalScore,
                maxTotal: maxScore,
                technical: technicalResult.score,
                maxTechnical: technicalResult.maxScore,
                fundamental: fundamentalResult.score,
                maxFundamental: fundamentalResult.maxScore
            },
            rating: rating,
            whyThisStock: bullishFactors,
            whyAnalysisMightBeWrong: [...bearishFactors, ...analyticalRisks],
            technicalDetails: technicalResult.analyses,
            fundamentalDetails: fundamentalResult.analyses,
            timestamp: new Date().toISOString()
        };
    }

    /**
     * Get rating based on total score
     * @param {number} score - Total score out of 100
     * @returns {object} Rating details
     */
    static getRating(score) {
        if (score >= 80) {
            return {
                label: 'Strong Buy',
                color: '#00C851',
                icon: '🟢',
                description: 'Exceptional opportunity - strong technicals and fundamentals align'
            };
        } else if (score >= 65) {
            return {
                label: 'Buy',
                color: '#4CAF50',
                icon: '🟢',
                description: 'Favorable setup with positive indicators'
            };
        } else if (score >= 50) {
            return {
                label: 'Hold',
                color: '#FFC107',
                icon: '🟡',
                description: 'Mixed signals - monitor for clearer direction'
            };
        } else if (score >= 35) {
            return {
                label: 'Sell',
                color: '#FF9800',
                icon: '🟠',
                description: 'Unfavorable conditions - consider reducing exposure'
            };
        } else {
            return {
                label: 'Strong Sell',
                color: '#F44336',
                icon: '🔴',
                description: 'Significant risks identified - avoid or exit position'
            };
        }
    }

    /**
     * Generate analytical risks and potential blind spots
     * @param {object} technical - Technical analysis result
     * @param {object} fundamental - Fundamental analysis result
     * @param {object} stockInfo - Stock information
     * @returns {array} List of potential risks
     */
    static generateAnalyticalRisks(technical, fundamental, stockInfo) {
        const risks = [];

        // Technical vs Fundamental divergence
        if (Math.abs(technical.score - fundamental.score) > 20) {
            if (technical.score > fundamental.score) {
                risks.push('Technical strength may not be supported by fundamentals - potential for mean reversion');
            } else {
                risks.push('Strong fundamentals not yet reflected in price - may require patience');
            }
        }

        // Market-wide risks
        risks.push('Macro factors (interest rates, geopolitical events) could override individual stock analysis');

        // Sector-specific risks for tech
        if (stockInfo.sector === 'Technology') {
            risks.push('Tech sector sensitive to rate expectations and growth sentiment shifts');
        }

        // High valuation risk
        if (fundamental.analyses?.peRatio?.value > 40) {
            risks.push('High valuation leaves little room for execution missteps');
        }

        // Momentum risk
        if (technical.score >= 45) {
            risks.push('Strong momentum stocks can reverse sharply on profit-taking');
        }

        // Add limitation disclaimer
        risks.push('Historical patterns may not repeat - past performance not indicative of future results');

        return risks;
    }

    /**
     * Rank multiple stocks by score
     * @param {array} recommendations - Array of recommendations
     * @returns {array} Sorted recommendations
     */
    static rankStocks(recommendations) {
        return recommendations.sort((a, b) => b.scores.total - a.scores.total);
    }

    /**
     * Filter stocks by minimum score
     * @param {array} recommendations - Array of recommendations
     * @param {number} minScore - Minimum score threshold
     * @returns {array} Filtered recommendations
     */
    static filterByScore(recommendations, minScore) {
        return recommendations.filter(r => r.scores.total >= minScore);
    }

    /**
     * Get top opportunities
     * @param {array} recommendations - Array of recommendations
     * @param {number} count - Number of top stocks to return
     * @returns {array} Top recommendations
     */
    static getTopOpportunities(recommendations, count = 10) {
        return this.rankStocks(recommendations).slice(0, count);
    }

    /**
     * Categorize recommendations by rating
     * @param {array} recommendations - Array of recommendations
     * @returns {object} Categorized recommendations
     */
    static categorizeByRating(recommendations) {
        return {
            strongBuy: recommendations.filter(r => r.rating.label === 'Strong Buy'),
            buy: recommendations.filter(r => r.rating.label === 'Buy'),
            hold: recommendations.filter(r => r.rating.label === 'Hold'),
            sell: recommendations.filter(r => r.rating.label === 'Sell'),
            strongSell: recommendations.filter(r => r.rating.label === 'Strong Sell')
        };
    }
}

// Export for browser
window.StockScorer = StockScorer;

// Export for Node.js/testing
if (typeof module !== 'undefined' && module.exports) {
    module.exports = StockScorer;
}
