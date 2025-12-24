/**
 * Alert/Notification Service
 * Handles browser notifications for stock opportunities
 */
class AlertService {
    constructor() {
        this.enabled = false;
        this.threshold = 65; // Default alert threshold
        this.history = [];
        this.soundEnabled = true;
    }

    /**
     * Initialize notification permissions
     * @returns {Promise<boolean>} Whether notifications are enabled
     */
    async initialize() {
        if (!('Notification' in window)) {
            console.warn('Browser does not support notifications');
            return false;
        }

        if (Notification.permission === 'granted') {
            this.enabled = true;
            return true;
        }

        if (Notification.permission !== 'denied') {
            const permission = await Notification.requestPermission();
            this.enabled = permission === 'granted';
            return this.enabled;
        }

        return false;
    }

    /**
     * Set the score threshold for alerts
     * @param {number} threshold - Minimum score to trigger alert (0-100)
     */
    setThreshold(threshold) {
        this.threshold = Math.max(0, Math.min(100, threshold));
    }

    /**
     * Toggle sound for notifications
     * @param {boolean} enabled - Whether to play sound
     */
    setSoundEnabled(enabled) {
        this.soundEnabled = enabled;
    }

    /**
     * Check if a recommendation should trigger an alert
     * @param {object} recommendation - Stock recommendation
     * @returns {boolean} Whether to send alert
     */
    shouldAlert(recommendation) {
        return recommendation.scores.total >= this.threshold;
    }

    /**
     * Send notification for a stock opportunity
     * @param {object} recommendation - Stock recommendation
     */
    async notify(recommendation) {
        if (!this.enabled || !this.shouldAlert(recommendation)) {
            return;
        }

        const { symbol, name, scores, rating } = recommendation;

        const title = `${rating.icon} ${symbol} - ${rating.label}`;
        const body = `${name}\nScore: ${scores.total}/100\n${rating.description}`;

        try {
            const notification = new Notification(title, {
                body: body,
                icon: this.getIconForRating(rating.label),
                tag: symbol,
                requireInteraction: true
            });

            notification.onclick = () => {
                window.focus();
                // Trigger event to show stock details
                window.dispatchEvent(new CustomEvent('stockAlertClicked', {
                    detail: recommendation
                }));
                notification.close();
            };

            // Log to history
            this.addToHistory(recommendation);

            // Play sound if enabled
            if (this.soundEnabled) {
                this.playAlertSound();
            }

        } catch (error) {
            console.error('Failed to send notification:', error);
        }
    }

    /**
     * Get icon path based on rating
     * @param {string} rating - Rating label
     * @returns {string} Icon path
     */
    getIconForRating(rating) {
        // Using data URIs for simple colored circles
        const colors = {
            'Strong Buy': '#00C851',
            'Buy': '#4CAF50',
            'Hold': '#FFC107',
            'Sell': '#FF9800',
            'Strong Sell': '#F44336'
        };

        const color = colors[rating] || '#4CAF50';

        // Return a simple SVG data URI
        return `data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="45" fill="${encodeURIComponent(color)}"/></svg>`;
    }

    /**
     * Add notification to history
     * @param {object} recommendation - Stock recommendation
     */
    addToHistory(recommendation) {
        this.history.unshift({
            recommendation,
            timestamp: new Date().toISOString(),
            read: false
        });

        // Keep only last 50 notifications
        if (this.history.length > 50) {
            this.history = this.history.slice(0, 50);
        }

        // Save to localStorage
        this.saveHistory();
    }

    /**
     * Get notification history
     * @returns {array} Notification history
     */
    getHistory() {
        return this.history;
    }

    /**
     * Mark notification as read
     * @param {number} index - History index
     */
    markAsRead(index) {
        if (this.history[index]) {
            this.history[index].read = true;
            this.saveHistory();
        }
    }

    /**
     * Clear all history
     */
    clearHistory() {
        this.history = [];
        localStorage.removeItem('stockAlertHistory');
    }

    /**
     * Save history to localStorage
     */
    saveHistory() {
        try {
            localStorage.setItem('stockAlertHistory', JSON.stringify(this.history));
        } catch (error) {
            console.warn('Failed to save alert history:', error);
        }
    }

    /**
     * Load history from localStorage
     */
    loadHistory() {
        try {
            const saved = localStorage.getItem('stockAlertHistory');
            if (saved) {
                this.history = JSON.parse(saved);
            }
        } catch (error) {
            console.warn('Failed to load alert history:', error);
        }
    }

    /**
     * Play alert sound
     */
    playAlertSound() {
        try {
            // Create a simple beep using Web Audio API
            const audioContext = new (window.AudioContext || window.webkitAudioContext)();
            const oscillator = audioContext.createOscillator();
            const gainNode = audioContext.createGain();

            oscillator.connect(gainNode);
            gainNode.connect(audioContext.destination);

            oscillator.frequency.value = 800;
            oscillator.type = 'sine';

            gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.3);

            oscillator.start(audioContext.currentTime);
            oscillator.stop(audioContext.currentTime + 0.3);
        } catch (error) {
            // Ignore audio errors
        }
    }

    /**
     * Send batch notifications for multiple opportunities
     * @param {array} recommendations - Array of recommendations
     */
    async notifyBatch(recommendations) {
        const opportunities = recommendations.filter(r => this.shouldAlert(r));

        if (opportunities.length === 0) return;

        if (opportunities.length === 1) {
            await this.notify(opportunities[0]);
        } else {
            // Send summary notification for multiple opportunities
            const title = `📊 ${opportunities.length} Stock Opportunities Found`;
            const symbols = opportunities.slice(0, 5).map(r => r.symbol).join(', ');
            const body = `Top picks: ${symbols}${opportunities.length > 5 ? '...' : ''}`;

            try {
                new Notification(title, {
                    body: body,
                    tag: 'batch-alert',
                    requireInteraction: true
                });

                if (this.soundEnabled) {
                    this.playAlertSound();
                }

                // Add all to history
                opportunities.forEach(r => this.addToHistory(r));

            } catch (error) {
                console.error('Failed to send batch notification:', error);
            }
        }
    }
}

// Export for browser
window.AlertService = AlertService;
