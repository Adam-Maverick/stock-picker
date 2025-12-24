/**
 * Stock Picking App - Main Application
 * Orchestrates all components and manages UI
 */
class StockPickerApp {
    constructor() {
        this.stockService = null;
        this.alertService = new AlertService();
        this.recommendations = [];
        this.isAnalyzing = false;
        this.apiKey = '';

        // Demo mode data for when API limits are reached
        this.demoMode = false;
    }

    /**
     * Initialize the application
     */
    async init() {
        // Load saved API key
        this.loadApiKey();

        // Initialize alert service
        await this.alertService.initialize();
        this.alertService.loadHistory();

        // Load Nasdaq 100 stocks
        await this.loadStockList();

        // Setup event listeners
        this.setupEventListeners();

        // If API key exists, initialize service
        if (this.apiKey) {
            this.stockService = new StockService(this.apiKey);
        }

        // Show welcome message
        this.showStatus('Ready to analyze. Click "Scan Markets" to find opportunities.', 'info');



        // Sync demo mode with UI and CONFIG
        const demoCheckbox = document.getElementById('demoMode');
        if (demoCheckbox) {
            // Use CONFIG setting if available, otherwise use checkbox default
            if (window.CONFIG && typeof window.CONFIG.USE_DEMO_MODE === 'boolean') {
                demoCheckbox.checked = window.CONFIG.USE_DEMO_MODE;
            }
            this.demoMode = demoCheckbox.checked;
        }

        // Set alert threshold from CONFIG if available
        if (window.CONFIG && window.CONFIG.ALERT_THRESHOLD) {
            const thresholdInput = document.getElementById('alertThreshold');
            if (thresholdInput) {
                thresholdInput.value = window.CONFIG.ALERT_THRESHOLD;
            }
            this.alertService.setThreshold(window.CONFIG.ALERT_THRESHOLD);
        }
    }

    /**
     * Load API key from config file or localStorage
     */
    loadApiKey() {
        // Priority: 1. CONFIG file (config.local.js), 2. localStorage
        if (window.CONFIG && window.CONFIG.FINNHUB_API_KEY) {
            this.apiKey = window.CONFIG.FINNHUB_API_KEY;
        } else {
            this.apiKey = localStorage.getItem('finnhubApiKey') || '';
        }
    }

    /**
     * Save API key
     */
    saveApiKey(key) {
        key = key.trim();

        if (key.length > 35) {
            this.showStatus('Warning: API Key seems too long. Did you paste it twice?', 'warning');
            // We still save it just in case, but warn the user
        }

        this.apiKey = key;
        localStorage.setItem('finnhubApiKey', key);
        this.stockService = new StockService(key);
        this.showStatus('Finnhub API key saved successfully!', 'success');
    }

    /**
     * Load Nasdaq 100 stock list
     */
    async loadStockList() {
        try {
            const response = await fetch('./data/nasdaq100.json');
            this.stockList = await response.json();
        } catch (error) {
            console.error('Failed to load stock list:', error);
            // Fallback to embedded list
            this.stockList = {
                stocks: [
                    { symbol: 'AAPL', name: 'Apple Inc.' },
                    { symbol: 'MSFT', name: 'Microsoft Corporation' },
                    { symbol: 'GOOGL', name: 'Alphabet Inc.' },
                    { symbol: 'AMZN', name: 'Amazon.com Inc.' },
                    { symbol: 'NVDA', name: 'NVIDIA Corporation' },
                    { symbol: 'META', name: 'Meta Platforms Inc.' },
                    { symbol: 'TSLA', name: 'Tesla Inc.' }
                ]
            };
        }
    }

    /**
     * Setup UI event listeners
     */
    setupEventListeners() {
        // Scan button
        document.getElementById('scanBtn').addEventListener('click', () => this.scanMarkets());



        // Alert threshold
        document.getElementById('alertThreshold').addEventListener('change', (e) => {
            this.alertService.setThreshold(parseInt(e.target.value));
        });

        // Enable notifications
        document.getElementById('enableNotifications').addEventListener('click', async () => {
            const enabled = await this.alertService.initialize();
            if (enabled) {
                this.showStatus('Notifications enabled!', 'success');
            } else {
                this.showStatus('Notifications blocked. Please enable in browser settings.', 'warning');
            }
        });

        // Filter buttons
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                this.filterResults(e.target.dataset.filter);
            });
        });

        // Demo mode toggle
        document.getElementById('demoMode')?.addEventListener('change', (e) => {
            this.demoMode = e.target.checked;
        });

        // Stock alert click handler
        window.addEventListener('stockAlertClicked', (e) => {
            this.showStockDetails(e.detail);
        });
    }

    /**
     * Scan markets for opportunities
     */
    async scanMarkets() {
        if (this.isAnalyzing) return;

        if (!this.apiKey && !this.demoMode) {
            this.showStatus('Please enter your Finnhub API key first. Get one free at finnhub.io', 'error');
            return;
        }

        this.isAnalyzing = true;
        this.recommendations = [];

        document.getElementById('scanBtn').disabled = true;
        document.getElementById('scanBtn').innerHTML = '<span class="loading"></span> Analyzing...';

        this.clearResults();
        this.showStatus('Starting market analysis...', 'info');

        try {
            const errors = [];
            if (this.demoMode) {
                await this.runDemoAnalysis();
            } else {
                // Finnhub allows 60 calls/min - we can scan all stocks!
                const stocksToAnalyze = this.stockList.stocks;
                const total = stocksToAnalyze.length;

                this.showStatus(`Analyzing ${total} stocks...`, 'info');

                for (let i = 0; i < stocksToAnalyze.length; i++) {
                    const stock = stocksToAnalyze[i];
                    try {
                        this.showStatus(`Analyzing ${stock.symbol} (${i + 1}/${total})...`, 'info');

                        // Fetch data from Finnhub (quote + profile + financials only - no candles needed)
                        const [quote, profile, financials] = await Promise.all([
                            this.stockService.getQuote(stock.symbol),
                            this.stockService.getProfile(stock.symbol),
                            this.stockService.getBasicFinancials(stock.symbol)
                        ]);

                        const currentPrice = quote.price;

                        // Build technical data using available metrics from quote and financials
                        // Since candle data is not available on free tier, we use:
                        // - Price vs 50/200 day MAs from financials
                        // - Price vs 52-week high/low for simplified momentum
                        // - Estimated RSI based on price position in 52-week range
                        const fiftyTwoWeekRange = financials.fiftyTwoWeekHigh - financials.fiftyTwoWeekLow;
                        const pricePosition = fiftyTwoWeekRange > 0
                            ? ((currentPrice - financials.fiftyTwoWeekLow) / fiftyTwoWeekRange) * 100
                            : 50;

                        // Estimate RSI-like value from 52-week position (0-100 scale)
                        const estimatedRSI = Math.min(100, Math.max(0, pricePosition));

                        // Estimate MAs when not available from API
                        // 50-day MA: Weight toward current price (75% current, 25% midpoint)
                        // 200-day MA: Use 52-week midpoint
                        const midpoint = (financials.fiftyTwoWeekHigh + financials.fiftyTwoWeekLow) / 2;
                        const sma50 = financials.fiftyDayMA || (currentPrice * 0.75 + midpoint * 0.25);
                        const sma200 = financials.twoHundredDayMA || midpoint;
                        const macdValue = sma50 - sma200;
                        const macdCurrent = {
                            macd: macdValue,
                            signal: macdValue * 0.9,
                            histogram: macdValue * 0.1
                        };
                        const macdPrevious = {
                            macd: macdValue * 0.95,
                            signal: macdValue * 0.88,
                            histogram: macdValue * 0.07
                        };

                        // Simplified Bollinger Bands using 52-week range
                        const bollingerBands = {
                            upper: financials.fiftyTwoWeekHigh || currentPrice * 1.1,
                            middle: (financials.fiftyTwoWeekHigh + financials.fiftyTwoWeekLow) / 2 || currentPrice,
                            lower: financials.fiftyTwoWeekLow || currentPrice * 0.9
                        };

                        const technicalData = {
                            rsi: estimatedRSI,
                            macdData: [macdCurrent, macdPrevious],
                            price: currentPrice,
                            sma50: sma50,
                            sma200: sma200,
                            bollingerBands: bollingerBands
                        };

                        const technicalResult = TechnicalAnalysis.calculateTechnicalScore(technicalData);

                        // Build fundamental data for scoring
                        const fundamentalData = {
                            peRatio: financials.peRatio,
                            earningsGrowth: financials.earningsGrowth,
                            revenueGrowth: financials.revenueGrowth,
                            profitMargin: financials.profitMargin,
                            debtToEquity: financials.debtToEquity,
                            returnOnEquity: financials.returnOnEquity,
                            sector: profile.sector
                        };

                        const fundamentalResult = FundamentalAnalysis.calculateFundamentalScore(fundamentalData);

                        // Generate recommendation
                        const stockInfo = {
                            symbol: stock.symbol,
                            name: profile.name || stock.name,
                            sector: profile.sector || 'Unknown',
                            price: currentPrice
                        };

                        const recommendation = StockScorer.generateRecommendation(
                            technicalResult,
                            fundamentalResult,
                            stockInfo
                        );

                        this.recommendations.push(recommendation);
                        this.displayStockCard(recommendation);

                    } catch (error) {
                        console.warn(`Analysis failed for ${stock.symbol}: ${error.message}`);
                        errors.push(`${stock.symbol}: ${error.message}`);
                        // Continue to next stock instead of stopping
                    }
                }
            }

            // Sort and display results
            this.recommendations = StockScorer.rankStocks(this.recommendations);
            this.displayResults();

            if (this.recommendations.length > 0) {
                // Notify about opportunities
                await this.alertService.notifyBatch(this.recommendations);
                this.showStatus(`Analysis complete! Analyzed ${this.recommendations.length} stocks.`, 'success');
            } else {
                // If NO results found, show the detailed errors
                const errorMsg = errors.length > 0 ? errors.slice(0, 3).join('; ') + '...' : 'Unknown error';
                this.showStatus(`Analysis failed. Errors: ${errorMsg}`, 'error');
            }

        } catch (error) {
            console.error('Scan error:', error);
            this.showStatus(`Analysis error: ${error.message}`, 'error');
        } finally {
            this.isAnalyzing = false;
            document.getElementById('scanBtn').disabled = false;
            document.getElementById('scanBtn').innerHTML = '🔍 Scan Markets';
        }
    }

    /**
     * Run demo analysis with simulated data
     */
    async runDemoAnalysis() {
        const demoData = this.generateDemoData();

        for (const data of demoData) {
            await new Promise(resolve => setTimeout(resolve, 300)); // Simulate delay

            this.showStatus(`Analyzing ${data.symbol}...`, 'info');

            const technicalResult = TechnicalAnalysis.calculateTechnicalScore(data.technical);
            const fundamentalResult = FundamentalAnalysis.calculateFundamentalScore(data.fundamental);

            const recommendation = StockScorer.generateRecommendation(
                technicalResult,
                fundamentalResult,
                data.info
            );

            this.recommendations.push(recommendation);
            this.displayStockCard(recommendation);
        }
    }

    /**
     * Generate demo data for testing
     */
    generateDemoData() {
        return [
            {
                symbol: 'NVDA',
                info: { symbol: 'NVDA', name: 'NVIDIA Corporation', sector: 'Technology', price: 495.22 },
                technical: {
                    rsi: 62,
                    macdData: [
                        { macd: 8.5, signal: 6.2, histogram: 2.3 },
                        { macd: 7.8, signal: 6.5, histogram: 1.3 }
                    ],
                    price: 495.22,
                    sma50: 475.50,
                    sma200: 420.30,
                    bollingerBands: { upper: 520, middle: 485, lower: 450 }
                },
                fundamental: {
                    peRatio: 65,
                    earningsGrowth: 0.580,
                    revenueGrowth: 0.265,
                    profitMargin: 0.552,
                    debtToEquity: 0.41,
                    returnOnEquity: 0.915,
                    sector: 'Technology'
                }
            },
            {
                symbol: 'AAPL',
                info: { symbol: 'AAPL', name: 'Apple Inc.', sector: 'Technology', price: 193.58 },
                technical: {
                    rsi: 48,
                    macdData: [
                        { macd: 1.2, signal: 1.8, histogram: -0.6 },
                        { macd: 1.5, signal: 1.9, histogram: -0.4 }
                    ],
                    price: 193.58,
                    sma50: 188.20,
                    sma200: 178.50,
                    bollingerBands: { upper: 198, middle: 190, lower: 182 }
                },
                fundamental: {
                    peRatio: 29.5,
                    earningsGrowth: 0.10,
                    revenueGrowth: 0.02,
                    profitMargin: 0.253,
                    debtToEquity: 1.81,
                    returnOnEquity: 1.47,
                    sector: 'Technology'
                }
            },
            {
                symbol: 'MSFT',
                info: { symbol: 'MSFT', name: 'Microsoft Corporation', sector: 'Technology', price: 374.58 },
                technical: {
                    rsi: 55,
                    macdData: [
                        { macd: 3.5, signal: 2.8, histogram: 0.7 },
                        { macd: 3.2, signal: 2.9, histogram: 0.3 }
                    ],
                    price: 374.58,
                    sma50: 365.40,
                    sma200: 335.20,
                    bollingerBands: { upper: 385, middle: 368, lower: 351 }
                },
                fundamental: {
                    peRatio: 35.2,
                    earningsGrowth: 0.27,
                    revenueGrowth: 0.13,
                    profitMargin: 0.359,
                    debtToEquity: 0.35,
                    returnOnEquity: 0.388,
                    sector: 'Technology'
                }
            },
            {
                symbol: 'GOOGL',
                info: { symbol: 'GOOGL', name: 'Alphabet Inc.', sector: 'Technology', price: 140.25 },
                technical: {
                    rsi: 42,
                    macdData: [
                        { macd: -0.8, signal: 0.2, histogram: -1.0 },
                        { macd: -0.3, signal: 0.4, histogram: -0.7 }
                    ],
                    price: 140.25,
                    sma50: 138.50,
                    sma200: 128.75,
                    bollingerBands: { upper: 148, middle: 139, lower: 130 }
                },
                fundamental: {
                    peRatio: 23.8,
                    earningsGrowth: 0.42,
                    revenueGrowth: 0.11,
                    profitMargin: 0.242,
                    debtToEquity: 0.10,
                    returnOnEquity: 0.275,
                    sector: 'Technology'
                }
            },
            {
                symbol: 'META',
                info: { symbol: 'META', name: 'Meta Platforms Inc.', sector: 'Technology', price: 352.40 },
                technical: {
                    rsi: 58,
                    macdData: [
                        { macd: 5.2, signal: 4.1, histogram: 1.1 },
                        { macd: 4.8, signal: 4.3, histogram: 0.5 }
                    ],
                    price: 352.40,
                    sma50: 340.80,
                    sma200: 298.50,
                    bollingerBands: { upper: 365, middle: 345, lower: 325 }
                },
                fundamental: {
                    peRatio: 26.5,
                    earningsGrowth: 0.73,
                    revenueGrowth: 0.23,
                    profitMargin: 0.290,
                    debtToEquity: 0.18,
                    returnOnEquity: 0.285,
                    sector: 'Technology'
                }
            },
            {
                symbol: 'AMZN',
                info: { symbol: 'AMZN', name: 'Amazon.com Inc.', sector: 'Technology', price: 153.42 },
                technical: {
                    rsi: 51,
                    macdData: [
                        { macd: 1.8, signal: 2.1, histogram: -0.3 },
                        { macd: 2.0, signal: 2.0, histogram: 0 }
                    ],
                    price: 153.42,
                    sma50: 148.90,
                    sma200: 135.60,
                    bollingerBands: { upper: 160, middle: 150, lower: 140 }
                },
                fundamental: {
                    peRatio: 45.2,
                    earningsGrowth: 0.35,
                    revenueGrowth: 0.12,
                    profitMargin: 0.065,
                    debtToEquity: 0.58,
                    returnOnEquity: 0.18,
                    sector: 'Technology'
                }
            },
            {
                symbol: 'TSLA',
                info: { symbol: 'TSLA', name: 'Tesla Inc.', sector: 'Consumer Cyclical', price: 248.50 },
                technical: {
                    rsi: 38,
                    macdData: [
                        { macd: -3.5, signal: -1.2, histogram: -2.3 },
                        { macd: -2.8, signal: -0.8, histogram: -2.0 }
                    ],
                    price: 248.50,
                    sma50: 255.30,
                    sma200: 238.90,
                    bollingerBands: { upper: 275, middle: 252, lower: 229 }
                },
                fundamental: {
                    peRatio: 72.5,
                    earningsGrowth: -0.23,
                    revenueGrowth: 0.02,
                    profitMargin: 0.079,
                    debtToEquity: 0.11,
                    returnOnEquity: 0.195,
                    sector: 'Consumer Cyclical'
                }
            },
            {
                symbol: 'INTC',
                info: { symbol: 'INTC', name: 'Intel Corporation', sector: 'Technology', price: 45.80 },
                technical: {
                    rsi: 28,
                    macdData: [
                        { macd: -2.1, signal: -1.5, histogram: -0.6 },
                        { macd: -1.8, signal: -1.3, histogram: -0.5 }
                    ],
                    price: 45.80,
                    sma50: 48.20,
                    sma200: 42.50,
                    bollingerBands: { upper: 52, middle: 47, lower: 42 }
                },
                fundamental: {
                    peRatio: 108,
                    earningsGrowth: -0.79,
                    revenueGrowth: -0.14,
                    profitMargin: 0.018,
                    debtToEquity: 0.47,
                    returnOnEquity: 0.015,
                    sector: 'Technology'
                }
            }
        ];
    }

    /**
     * Display stock card in results
     */
    displayStockCard(recommendation) {
        const container = document.getElementById('stockGrid');
        const card = this.createStockCard(recommendation);
        container.appendChild(card);
    }

    /**
     * Create stock card HTML element
     */
    createStockCard(rec) {
        const card = document.createElement('div');
        card.className = `stock-card ${rec.rating.label.toLowerCase().replace(' ', '-')}`;
        card.dataset.score = rec.scores.total;
        card.dataset.rating = rec.rating.label;

        const bullishList = rec.whyThisStock.slice(0, 4).map(f => `<li>${f}</li>`).join('');
        const bearishList = rec.whyAnalysisMightBeWrong.slice(0, 4).map(f => `<li>${f}</li>`).join('');

        card.innerHTML = `
            <div class="card-header">
                <div class="stock-info">
                    <span class="rating-icon">${rec.rating.icon}</span>
                    <h3 class="stock-symbol">${rec.symbol}</h3>
                    <span class="stock-name">${rec.name}</span>
                </div>
                <div class="score-badge" style="background: ${rec.rating.color}">
                    ${rec.scores.total}/100
                </div>
            </div>
            
            <div class="rating-label" style="color: ${rec.rating.color}">
                ${rec.rating.label}
            </div>
            
            <div class="scores-breakdown">
                <div class="score-item">
                    <span class="score-label">Technical</span>
                    <div class="score-bar">
                        <div class="score-fill technical" style="width: ${(rec.scores.technical / rec.scores.maxTechnical) * 100}%"></div>
                    </div>
                    <span class="score-value">${rec.scores.technical}/${rec.scores.maxTechnical}</span>
                </div>
                <div class="score-item">
                    <span class="score-label">Fundamental</span>
                    <div class="score-bar">
                        <div class="score-fill fundamental" style="width: ${(rec.scores.fundamental / rec.scores.maxFundamental) * 100}%"></div>
                    </div>
                    <span class="score-value">${rec.scores.fundamental}/${rec.scores.maxFundamental}</span>
                </div>
            </div>

            <div class="analysis-section bullish">
                <h4>📈 Why This Stock</h4>
                <ul>${bullishList || '<li>No strong bullish signals</li>'}</ul>
            </div>

            <div class="analysis-section bearish">
                <h4>⚠️ Why Analysis Might Be Wrong</h4>
                <ul>${bearishList}</ul>
            </div>

            <div class="card-footer">
                <span class="sector-tag">${rec.sector}</span>
                <span class="price">$${rec.price?.toFixed(2) || 'N/A'}</span>
            </div>
        `;

        card.addEventListener('click', () => this.showStockDetails(rec));

        return card;
    }

    /**
     * Display all results
     */
    displayResults() {
        this.clearResults();
        this.recommendations.forEach(rec => this.displayStockCard(rec));

        // Update summary
        const categorized = StockScorer.categorizeByRating(this.recommendations);
        document.getElementById('summaryStats').innerHTML = `
            <div class="stat strong-buy">
                <span class="stat-count">${categorized.strongBuy.length}</span>
                <span class="stat-label">Strong Buy</span>
            </div>
            <div class="stat buy">
                <span class="stat-count">${categorized.buy.length}</span>
                <span class="stat-label">Buy</span>
            </div>
            <div class="stat hold">
                <span class="stat-count">${categorized.hold.length}</span>
                <span class="stat-label">Hold</span>
            </div>
            <div class="stat sell">
                <span class="stat-count">${categorized.sell.length + categorized.strongSell.length}</span>
                <span class="stat-label">Sell</span>
            </div>
        `;
    }

    /**
     * Clear results grid
     */
    clearResults() {
        document.getElementById('stockGrid').innerHTML = '';
        document.getElementById('summaryStats').innerHTML = '';
    }

    /**
     * Filter results by rating
     */
    filterResults(filter) {
        const cards = document.querySelectorAll('.stock-card');

        cards.forEach(card => {
            if (filter === 'all') {
                card.style.display = 'block';
            } else {
                const rating = card.dataset.rating.toLowerCase();
                card.style.display = rating.includes(filter) ? 'block' : 'none';
            }
        });
    }

    /**
     * Show detailed stock modal
     */
    showStockDetails(recommendation) {
        const modal = document.getElementById('stockModal');
        const content = document.getElementById('modalContent');

        const techDetails = Object.entries(recommendation.technicalDetails || {})
            .map(([key, val]) => `<li><strong>${key}:</strong> ${val.description}</li>`)
            .join('');

        const fundDetails = Object.entries(recommendation.fundamentalDetails || {})
            .map(([key, val]) => `<li><strong>${key}:</strong> ${val.description}</li>`)
            .join('');

        content.innerHTML = `
            <div class="modal-header">
                <h2>${recommendation.rating.icon} ${recommendation.symbol} - ${recommendation.name}</h2>
                <span class="modal-score" style="background: ${recommendation.rating.color}">
                    ${recommendation.scores.total}/100 - ${recommendation.rating.label}
                </span>
            </div>

            <div class="modal-body">
                <div class="detail-section">
                    <h3>📊 Technical Analysis (${recommendation.scores.technical}/${recommendation.scores.maxTechnical})</h3>
                    <ul>${techDetails}</ul>
                </div>

                <div class="detail-section">
                    <h3>💼 Fundamental Analysis (${recommendation.scores.fundamental}/${recommendation.scores.maxFundamental})</h3>
                    <ul>${fundDetails}</ul>
                </div>

                <div class="detail-section bullish">
                    <h3>📈 Why This Stock (Bull Case)</h3>
                    <ul>${recommendation.whyThisStock.map(f => `<li>${f}</li>`).join('')}</ul>
                </div>

                <div class="detail-section bearish">
                    <h3>⚠️ Why Analysis Might Be Wrong (Bear Case)</h3>
                    <ul>${recommendation.whyAnalysisMightBeWrong.map(f => `<li>${f}</li>`).join('')}</ul>
                </div>
            </div>

            <div class="modal-footer">
                <small>Analysis generated: ${new Date(recommendation.timestamp).toLocaleString()}</small>
            </div>
        `;

        modal.classList.add('active');
    }

    /**
     * Show status message
     */
    showStatus(message, type = 'info') {
        const statusEl = document.getElementById('statusMessage');
        statusEl.textContent = message;
        statusEl.className = `status-message ${type}`;
    }
}

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.app = new StockPickerApp();
    window.app.init();

    // Close modal on click outside
    document.getElementById('stockModal').addEventListener('click', (e) => {
        if (e.target.id === 'stockModal') {
            e.target.classList.remove('active');
        }
    });

    // Close modal on escape
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            document.getElementById('stockModal').classList.remove('active');
        }
    });

    // Close modal via close button
    document.getElementById('modalCloseBtn')?.addEventListener('click', () => {
        document.getElementById('stockModal').classList.remove('active');
    });
});
