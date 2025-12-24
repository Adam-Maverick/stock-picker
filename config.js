/**
 * Configuration file for Stock Picker Pro
 * 
 * INSTRUCTIONS:
 * 1. Copy this file to config.local.js
 * 2. Add your real API key to config.local.js
 * 3. The app will automatically use config.local.js if it exists
 * 
 * IMPORTANT: Never commit config.local.js to version control!
 * Add "config.local.js" to your .gitignore file.
 */
window.CONFIG = {
    // Get your free API key at: https://finnhub.io/
    FINNHUB_API_KEY: '',

    // Set to true to use demo data instead of API calls
    USE_DEMO_MODE: true,

    // Alert threshold score (0-100)
    ALERT_THRESHOLD: 65
};
