// Configuration
const GOOGLE_SHEETS_CSV_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vSrTq3pkSJ4WziA5La7_NglgUhyGL58tPNiQgBLFopDqvaj9BQrR3Mnlb38lm5ueFeZv9eh6Ss70bPd/pub?output=csv';

// Global variables
let participantsData = [];
let loadingAttempts = 0;
const MAX_LOADING_ATTEMPTS = 3;

// Initialize application when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    initializeTabNavigation();
    loadParticipantsData();
    setupEventListeners();
});

/**
 * Initialize tab navigation functionality
 */
function initializeTabNavigation() {
    const tabButtons = document.querySelectorAll('.tab-btn');
    const tabPanes = document.querySelectorAll('.tab-pane');

    tabButtons.forEach(button => {
        button.addEventListener('click', function() {
            const targetTab = this.getAttribute('data-tab');
            
            // Remove active class from all buttons and panes
            tabButtons.forEach(btn => btn.classList.remove('active'));
            tabPanes.forEach(pane => pane.classList.remove('active'));
            
            // Add active class to clicked button and corresponding pane
            this.classList.add('active');
            const targetPane = document.getElementById(targetTab);
            targetPane.classList.add('active');
            
            // Add smooth transition effect
            targetPane.style.opacity = '0';
            setTimeout(() => {
                targetPane.style.opacity = '1';
            }, 50);

            // If switching to apply tab, refresh participants data
            if (targetTab === 'apply') {
                refreshParticipantsIfNeeded();
            }
            
            // Track tab interaction
            trackUserInteraction('tab_click', targetTab);
        });
    });
}

/**
 * Load participants data from Google Sheets
 */
async function loadParticipantsData() {
    const participantsContainer = document.getElementById('participants-container');
    
    try {
        showLoadingState();
        console.log('Fetching participants data from Google Sheets...');
        
        const response = await fetch(GOOGLE_SHEETS_CSV_URL, {
            method: 'GET',
            headers: {
                'Accept': 'text/csv',
            },
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const csvData = await response.text();
        console.log('CSV data received:', csvData.substring(0, 200) + '...');
        
        // Parse CSV data
        participantsData = parseCSVData(csvData);
        console.log('Parsed participants data:', participantsData);
        
        if (participantsData.length === 0) {
            showNoApplicantsState();
        } else {
            displayParticipants(participantsData);
        }
        
    } catch (error) {
        console.error('Error loading participants data:', error);
        handleLoadingError(error);
    }
}

/**
 * Parse CSV data into participant objects
 */
function parseCSVData(csvData) {
    try {
        const lines = csvData.trim().split('\n');
        
        if (lines.length < 2) {
            console.log('No participant data found in CSV');
            return [];
        }

        // Get headers from first line
        const headers = parseCSVLine(lines[0]);
        console.log('CSV Headers:', headers);
        
        const participants = [];
        
        // Process each data row
        for (let i = 1; i < lines.length; i++) {
            const values = parseCSVLine(lines[i]);
            
            if (values.length === 0 || values.every(val => !val.trim())) {
                continue; // Skip empty rows
            }
            
            const participant = {};
            headers.forEach((header, index) => {
                participant[header.trim()] = values[index] ? values[index].trim() : '';
            });
            
            // Validate participant data
            if (participant['Student Name'] || participant['Name'] || 
                Object.values(participant).some(val => val && val.trim())) {
                participants.push(participant);
            }
        }
        
        console.log(`Parsed ${participants.length} participants`);
        return participants;
        
    } catch (error) {
        console.error('Error parsing CSV data:', error);
        return [];
    }
}

/**
 * Parse a single CSV line handling quoted values
 */
function parseCSVLine(line) {
    const result = [];
    let current = '';
    let inQuotes = false;
    
    for (let i = 0; i < line.length; i++) {
        const char = line[i];
        
        if (char === '"') {
            inQuotes = !inQuotes;
        } else if (char === ',' && !inQuotes) {
            result.push(current);
            current = '';
        } else {
            current += char;
        }
    }
    
    result.push(current);
    return result.map(item => item.replace(/^"|"$/g, ''));
}

/**
 * Display participants in the UI
 */
function displayParticipants(participants) {
    const participantsContainer = document.getElementById('participants-container');
    
    if (participants.length === 0) {
        showNoApplicantsState();
        return;
    }
    
    participantsContainer.innerHTML = '';
    
    // Add total count header
    const countHeader = document.createElement('div');
    countHeader.className = 'participants-count';
    countHeader.innerHTML = `
        <div class="count-display">
            <i class="fas fa-users"></i>
            <h4>Total Applications Received: ${participants.length}</h4>
            <p>Showing latest ${Math.min(participants.length, 2)} applicant${participants.length > 1 ? 's' : ''}</p>
        </div>
    `;
    participantsContainer.appendChild(countHeader);
    
    // Display maximum 2 participants (latest first)
    const displayParticipants = participants.slice(0, 2);
    
    displayParticipants.forEach((participant, index) => {
        const participantCard = createParticipantCard(participant, index);
        participantsContainer.appendChild(participantCard);
    });
    
    console.log(`Displayed ${displayParticipants.length} participant cards out of ${participants.length} total`);
}

/**
 * Create a participant card element
 */
function createParticipantCard(participant, index) {
    const card = document.createElement('div');
    card.className = 'participant-card';
    card.style.animationDelay = `${index * 0.1}s`;
    
    // Extract participant information with flexible field mapping
    const name = participant['Student Name'] || participant['Name'] || 'Anonymous';
    const branch = participant['Branch/Department'] || participant['Branch'] || participant['Department'] || 'N/A';
    const email = participant['Email ID'] || participant['Email'] || '';
    const mobile = participant['Mobile Number'] || participant['Mobile'] || participant['Phone'] || '';
    const year = participant['Year of Study'] || participant['Year'] || '';
    const linkedin = participant['LinkedIn Profile'] || participant['LinkedIn'] || '';
    
    // Create avatar with first letter of name
    const avatarLetter = name.charAt(0).toUpperCase();
    
    card.innerHTML = `
        <div class="participant-header">
            <div class="participant-avatar">
                ${avatarLetter}
            </div>
            <div class="participant-info">
                <h4>${escapeHTML(name)}</h4>
                <p>${escapeHTML(branch)}${year ? ` - Year ${escapeHTML(year)}` : ''}</p>
            </div>
        </div>
        <div class="participant-details">
            ${email ? `
                <div class="detail-item">
                    <strong>Email:</strong>
                    <span>${escapeHTML(email)}</span>
                </div>
            ` : ''}
            ${mobile ? `
                <div class="detail-item">
                    <strong>Mobile:</strong>
                    <span>${escapeHTML(mobile)}</span>
                </div>
            ` : ''}
        </div>
        ${linkedin && isValidURL(linkedin) ? `
            <a href="${escapeHTML(linkedin)}" target="_blank" class="linkedin-link" rel="noopener noreferrer">
                <i class="fab fa-linkedin"></i>
                View LinkedIn Profile
            </a>
        ` : ''}
    `;
    
    return card;
}

/**
 * Show loading state
 */
function showLoadingState() {
    const participantsContainer = document.getElementById('participants-container');
    participantsContainer.innerHTML = `
        <div class="loading">
            <i class="fas fa-spinner fa-spin"></i>
            <p>Loading applicants...</p>
            <p style="font-size: 0.9rem; color: #95a5a6; margin-top: 0.5rem;">
                Fetching data from Google Forms responses...
            </p>
        </div>
    `;
}

/**
 * Show no applicants state
 */
function showNoApplicantsState() {
    const participantsContainer = document.getElementById('participants-container');
    participantsContainer.innerHTML = `
        <div class="no-applicants">
            <i class="fas fa-users"></i>
            <p>No applications received yet. Be the first to apply!</p>
            <p style="font-size: 0.9rem; color: #95a5a6; margin-top: 0.5rem;">
                Applications will appear here once students submit the Google Form.
            </p>
            <button onclick="loadParticipantsData()" class="apply-btn" style="margin-top: 1rem;">
                <i class="fas fa-refresh"></i>
                Refresh Data
            </button>
        </div>
    `;
}

/**
 * Handle loading errors
 */
function handleLoadingError(error) {
    const participantsContainer = document.getElementById('participants-container');
    loadingAttempts++;
    
    let errorMessage = 'Failed to load participants data.';
    let suggestion = 'Please check your internet connection and try again.';
    
    if (error.message.includes('404')) {
        errorMessage = 'Google Sheets data not found.';
        suggestion = 'The form responses may not be published yet.';
    } else if (error.message.includes('403')) {
        errorMessage = 'Access denied to Google Sheets data.';
        suggestion = 'Please ensure the sheet is published publicly.';
    } else if (error.message.includes('Failed to fetch')) {
        errorMessage = 'Network connection error.';
        suggestion = 'Please check your internet connection.';
    }
    
    participantsContainer.innerHTML = `
        <div class="error-message">
            <i class="fas fa-exclamation-triangle"></i>
            <strong>${errorMessage}</strong>
            <p>${suggestion}</p>
            <p style="font-size: 0.9rem; margin-top: 1rem;">
                Error details: ${error.message}
            </p>
            ${loadingAttempts < MAX_LOADING_ATTEMPTS ? `
                <button onclick="loadParticipantsData()" class="apply-btn" style="margin-top: 1rem;">
                    <i class="fas fa-refresh"></i>
                    Try Again (${loadingAttempts}/${MAX_LOADING_ATTEMPTS})
                </button>
            ` : `
                <p style="font-size: 0.9rem; color: #e74c3c; margin-top: 1rem;">
                    Maximum retry attempts reached. Please refresh the page.
                </p>
            `}
        </div>
    `;
}

/**
 * Refresh participants data if needed
 */
function refreshParticipantsIfNeeded() {
    // Check if data is older than 5 minutes
    const lastLoadTime = localStorage.getItem('lastParticipantsLoad');
    const now = new Date().getTime();
    const fiveMinutes = 5 * 60 * 1000;
    
    if (!lastLoadTime || (now - parseInt(lastLoadTime)) > fiveMinutes) {
        console.log('Refreshing participants data...');
        loadParticipantsData();
        localStorage.setItem('lastParticipantsLoad', now.toString());
    }
}

/**
 * Handle QR code error
 */
function handleQRCodeError() {
    const qrImage = document.getElementById('qr-image');
    
    if (qrImage) {
        qrImage.addEventListener('error', function() {
            console.log('QR code image failed to load');
            // Create fallback content
            const qrContainer = this.parentElement;
            qrContainer.innerHTML = `
                <div class="qr-fallback">
                    <i class="fas fa-qrcode" style="font-size: 4rem; color: #7f8c8d; margin-bottom: 1rem;"></i>
                    <p style="color: #e74c3c; font-weight: bold;">QR Code not available</p>
                    <p style="color: #7f8c8d;">Please use the link below to apply</p>
                </div>
            `;
        });
        
        qrImage.addEventListener('load', function() {
            console.log('QR code image loaded successfully');
        });
    }
}

/**
 * Setup additional event listeners
 */
function setupEventListeners() {
    // Logo click to scroll to top
    const logo = document.querySelector('.logo');
    if (logo) {
        logo.addEventListener('click', smoothScrollToTop);
    }
    
    // QR code error handling
    handleQRCodeError();
    
    // External link tracking
    document.addEventListener('click', function(e) {
        if (e.target.matches('.apply-btn') || e.target.closest('.apply-btn')) {
            trackUserInteraction('apply_button_click', 'google_form_link');
        }
        
        if (e.target.matches('.linkedin-link') || e.target.closest('.linkedin-link')) {
            trackUserInteraction('linkedin_click', 'participant_profile');
        }
        
        if (e.target.matches('.social-link') || e.target.closest('.social-link')) {
            const linkText = e.target.textContent || e.target.closest('.social-link').textContent;
            trackUserInteraction('social_link_click', linkText.trim());
        }
    });
    
    // Keyboard navigation for accessibility
    setupKeyboardNavigation();
    
    // Performance monitoring
    measurePageLoadTime();
}

/**
 * Setup keyboard navigation
 */
function setupKeyboardNavigation() {
    document.addEventListener('keydown', function(e) {
        const activeElement = document.activeElement;
        
        if (e.key === 'Enter' || e.key === ' ') {
            if (activeElement.classList.contains('tab-btn')) {
                e.preventDefault();
                activeElement.click();
            }
        }
        
        // Arrow key navigation for tabs
        if (activeElement.classList.contains('tab-btn')) {
            const tabButtons = Array.from(document.querySelectorAll('.tab-btn'));
            const currentIndex = tabButtons.indexOf(activeElement);
            
            if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
                e.preventDefault();
                const nextIndex = (currentIndex + 1) % tabButtons.length;
                tabButtons[nextIndex].focus();
            }
            
            if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
                e.preventDefault();
                const prevIndex = (currentIndex - 1 + tabButtons.length) % tabButtons.length;
                tabButtons[prevIndex].focus();
            }
        }
    });
}

/**
 * Utility Functions
 */

function smoothScrollToTop() {
    window.scrollTo({
        top: 0,
        behavior: 'smooth'
    });
}

function escapeHTML(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function isValidURL(string) {
    try {
        new URL(string);
        return true;
    } catch (_) {
        return false;
    }
}

function trackUserInteraction(action, element) {
    console.log('User interaction tracked:', {
        action: action,
        element: element,
        timestamp: new Date().toISOString(),
        page: window.location.pathname
    });
    
    // In a real application, this would send data to analytics service
}

function measurePageLoadTime() {
    window.addEventListener('load', function() {
        const loadTime = performance.now();
        console.log('Page load time:', loadTime.toFixed(2), 'ms');
        trackUserInteraction('page_load', `${loadTime.toFixed(2)}ms`);
    });
}

/**
 * Error handling for uncaught JavaScript errors
 */
window.addEventListener('error', function(e) {
    console.error('JavaScript error occurred:', e.error);
    
    // Show user-friendly error message for critical errors
    if (e.error && e.error.message.includes('fetch')) {
        const participantsContainer = document.getElementById('participants-container');
        if (participantsContainer && participantsContainer.querySelector('.loading')) {
            handleLoadingError(e.error);
        }
    }
});

/**
 * Handle online/offline status
 */
window.addEventListener('online', function() {
    console.log('Connection restored');
    if (document.querySelector('.error-message')) {
        loadParticipantsData();
    }
});

window.addEventListener('offline', function() {
    console.log('Connection lost');
});

/**
 * Service worker registration for future offline functionality
 */
if ('serviceWorker' in navigator) {
    window.addEventListener('load', function() {
        console.log('Service worker support detected');
        // Service worker registration would go here in the future
    });
}

// Export functions for testing (if needed)
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        parseCSVData,
        createParticipantCard,
        escapeHTML,
        isValidURL
    };
}
