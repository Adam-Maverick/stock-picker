/**
 * Stock Service - Finnhub API Integration
 * Handles all API calls to Finnhub for stock data
 */
class StockService {
    constructor(apiKey) {
        this.apiKey = apiKey;
        this.baseUrl = 'https://finnhub.io/api/v1';
        this.lastCallTime = 0;
        this.minInterval = 1100; // 1.1 seconds between calls (60 calls/min limit = 1 per second, adding buffer)
    }

    /**
     * Rate limiter - ensures we don't exceed API limits
     * Finnhub free tier: 60 calls/min
     */
    async rateLimiter() {
        const now = Date.now();
        const timeSinceLastCall = now - this.lastCallTime;

        if (timeSinceLastCall < this.minInterval) {
            await new Promise(resolve =>
                setTimeout(resolve, this.minInterval - timeSinceLastCall)
            );
        }

        this.lastCallTime = Date.now();
    }

    /**
     * Handle API response and check for errors
     */
    async handleApiResponse(response, symbol) {
        if (!response.ok) {
            if (response.status === 429) {
                throw new Error(`Rate limit exceeded. Please wait and try again.`);
            }
            if (response.status === 401 || response.status === 403) {
                throw new Error(`Invalid API key. Please check your Finnhub API key.`);
            }
            throw new Error(`API error: ${response.status} ${response.statusText}`);
        }

        const data = await response.json();

        // Finnhub returns empty object or specific error for invalid symbols
        if (data.error) {
            throw new Error(`Finnhub API Error: ${data.error}`);
        }

        return data;
    }

    /**
     * Get real-time quote for a symbol
     * Returns: { price, change, percentChange, high, low, open, previousClose }
     */
    async getQuote(symbol) {
        await this.rateLimiter();

        const url = `${this.baseUrl}/quote?symbol=${symbol}&token=${this.apiKey}`;

        try {
            const response = await fetch(url);
            const data = await this.handleApiResponse(response, symbol);

            // Finnhub quote response: c=current, d=change, dp=percent change, h=high, l=low, o=open, pc=previous close
            if (data.c === 0 && data.pc === 0) {
                throw new Error(`No quote data available for ${symbol}`);
            }

            return {
                symbol: symbol,
                price: data.c,
                change: data.d,
                percentChange: data.dp,
                high: data.h,
                low: data.l,
                open: data.o,
                previousClose: data.pc,
                timestamp: data.t
            };
        } catch (error) {
            console.error(`Error fetching quote for ${symbol}:`, error);
            throw error;
        }
    }

    /**
     * Get historical candle data for technical analysis
     * Returns array of { close, high, low, open, volume, timestamp }
     */
    async getCandles(symbol, days = 200) {
        await this.rateLimiter();

        const now = Math.floor(Date.now() / 1000);
        const from = now - (days * 24 * 60 * 60);

        const url = `${this.baseUrl}/stock/candle?symbol=${symbol}&resolution=D&from=${from}&to=${now}&token=${this.apiKey}`;

        try {
            const response = await fetch(url);
            const data = await this.handleApiResponse(response, symbol);

            if (data.s === 'no_data' || !data.c || data.c.length === 0) {
                throw new Error(`No historical data available for ${symbol}`);
            }

            // Transform to array of candle objects
            const candles = [];
            for (let i = 0; i < data.c.length; i++) {
                candles.push({
                    close: data.c[i],
                    high: data.h[i],
                    low: data.l[i],
                    open: data.o[i],
                    volume: data.v[i],
                    timestamp: data.t[i]
                });
            }

            return candles;
        } catch (error) {
            console.error(`Error fetching candles for ${symbol}:`, error);
            throw error;
        }
    }

    /**
     * Get company profile (name, sector, etc.)
     * Returns: { name, sector, industry, marketCap, ... }
     */
    async getProfile(symbol) {
        await this.rateLimiter();

        const url = `${this.baseUrl}/stock/profile2?symbol=${symbol}&token=${this.apiKey}`;

        try {
            const response = await fetch(url);
            const data = await this.handleApiResponse(response, symbol);

            if (!data.name) {
                // Profile might be empty for some symbols, return basic info
                return {
                    symbol: symbol,
                    name: symbol,
                    sector: 'Unknown',
                    industry: 'Unknown',
                    marketCap: 0,
                    country: 'US'
                };
            }

            return {
                symbol: data.ticker || symbol,
                name: data.name,
                sector: data.finnhubIndustry || 'Unknown',
                industry: data.finnhubIndustry || 'Unknown',
                marketCap: data.marketCapitalization * 1000000, // Finnhub returns in millions
                country: data.country,
                logo: data.logo,
                weburl: data.weburl,
                ipo: data.ipo,
                exchange: data.exchange
            };
        } catch (error) {
            console.error(`Error fetching profile for ${symbol}:`, error);
            // Return basic profile on error
            return {
                symbol: symbol,
                name: symbol,
                sector: 'Unknown',
                industry: 'Unknown',
                marketCap: 0,
                country: 'US'
            };
        }
    }

    /**
     * Get basic financial metrics (P/E, margins, etc.)
     * Returns: { peRatio, profitMargin, returnOnEquity, ... }
     */
    async getBasicFinancials(symbol) {
        await this.rateLimiter();

        const url = `${this.baseUrl}/stock/metric?symbol=${symbol}&metric=all&token=${this.apiKey}`;

        try {
            const response = await fetch(url);
            const data = await this.handleApiResponse(response, symbol);

            const metrics = data.metric || {};

            return {
                // Valuation
                peRatio: metrics.peNormalizedAnnual || metrics.peTTM || 0,
                pegRatio: metrics.pegRatio || 0,
                priceToBook: metrics.pbAnnual || metrics.pbQuarterly || 0,
                priceToSales: metrics.psAnnual || metrics.psTTM || 0,

                // Profitability
                profitMargin: (metrics.netProfitMarginTTM || 0) / 100,
                operatingMargin: (metrics.operatingMarginTTM || 0) / 100,
                grossMargin: (metrics.grossMarginTTM || 0) / 100,

                // Returns
                returnOnEquity: (metrics.roeTTM || 0) / 100,
                returnOnAssets: (metrics.roaTTM || 0) / 100,

                // Growth (YoY)
                revenueGrowth: (metrics.revenueGrowthQuarterlyYoy || metrics.revenueGrowthTTMYoy || 0) / 100,
                earningsGrowth: (metrics.epsGrowthQuarterlyYoy || metrics.epsGrowthTTMYoy || 0) / 100,

                // Financial Health
                currentRatio: metrics.currentRatioQuarterly || metrics.currentRatioAnnual || 0,
                quickRatio: metrics.quickRatioQuarterly || metrics.quickRatioAnnual || 0,
                debtToEquity: (metrics['totalDebt/totalEquityQuarterly'] || metrics['totalDebt/totalEquityAnnual'] || 0),

                // Dividends
                dividendYield: (metrics.dividendYieldIndicatedAnnual || 0) / 100,

                fiftyTwoWeekHigh: metrics['52WeekHigh'] || 0,
                fiftyTwoWeekLow: metrics['52WeekLow'] || 0,
                // Note: Finnhub free tier doesn't provide MA data directly
                // We'll estimate MAs in app.js using 52-week data
                fiftyDayMA: 0,
                twoHundredDayMA: 0,

                // Beta
                beta: metrics.beta || 0
            };
        } catch (error) {
            console.error(`Error fetching financials for ${symbol}:`, error);
            // Return empty metrics on error
            return {
                peRatio: 0,
                profitMargin: 0,
                returnOnEquity: 0,
                revenueGrowth: 0,
                earningsGrowth: 0,
                debtToEquity: 0,
                currentRatio: 0,
                dividendYield: 0,
                fiftyTwoWeekHigh: 0,
                fiftyTwoWeekLow: 0,
                fiftyDayMA: 0,
                twoHundredDayMA: 0,
                beta: 0
            };
        }
    }
}

// Expose to global scope
window.StockService = StockService;

// Export for Node.js/testing
if (typeof module !== 'undefined' && module.exports) {
    module.exports = StockService;
}
