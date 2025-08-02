// Configuration - Fixed CSV URL
const GOOGLE_SHEETS_CSV_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vSrTq3pkSJ4WziA5La7_NglgUhyGL58tPNiQgBLFopDqvaj9BQrR3Mnlb38lm5ueFeZv9eh6Ss70bPd/pub?output=csv';

// Alternative URL for CORS-free access
const PROXY_URL = 'https://api.allorigins.win/get?url=' + encodeURIComponent(GOOGLE_SHEETS_CSV_URL);

// Global variables
let participantsData = [];
let loadingAttempts = 0;
const MAX_LOADING_ATTEMPTS = 3;

// Initialize application when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    initializeTabNavigation();
    setupEventListeners();
    // Initial load of participants data
    loadParticipantsData();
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
 * Setup additional event listeners
 */
function setupEventListeners() {
    // Add refresh button functionality
    document.addEventListener('click', function(e) {
        if (e.target.matches('.refresh-btn') || e.target.closest('.refresh-btn')) {
            e.preventDefault();
            loadParticipantsData();
        }
    });

    // Handle visibility change to refresh data when tab becomes visible
    document.addEventListener('visibilitychange', function() {
        if (!document.hidden) {
            const activeTab = document.querySelector('.tab-pane.active');
            if (activeTab && activeTab.id === 'apply') {
                refreshParticipantsIfNeeded();
            }
        }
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
        console.log('URL:', GOOGLE_SHEETS_CSV_URL);
        
        let csvData;
        let response;
        
        try {
            // First try direct access
            response = await fetch(GOOGLE_SHEETS_CSV_URL, {
                method: 'GET',
                mode: 'cors',
                headers: {
                    'Accept': 'text/csv,text/plain,*/*',
                },
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status} - ${response.statusText}`);
            }

            csvData = await response.text();
        } catch (directError) {
            console.log('Direct access failed, trying proxy...', directError.message);
            
            try {
                // Fallback to proxy for CORS issues
                response = await fetch(PROXY_URL, {
                    method: 'GET',
                    headers: {
                        'Accept': 'application/json',
                    },
                });

                if (!response.ok) {
                    throw new Error(`Proxy error! status: ${response.status} - ${response.statusText}`);
                }

                const proxyData = await response.json();
                csvData = proxyData.contents;
            } catch (proxyError) {
                console.log('Proxy access also failed:', proxyError.message);
                throw new Error(`Both direct and proxy access failed. Direct: ${directError.message}, Proxy: ${proxyError.message}`);
            }
        }
        console.log('CSV data received (first 300 chars):', csvData.substring(0, 300));
        
        // Parse CSV data
        participantsData = parseCSVData(csvData);
        console.log('Parsed participants data:', participantsData);
        
        if (participantsData.length === 0) {
            showNoApplicantsState();
        } else {
            displayParticipants(participantsData);
        }
        
        // Reset loading attempts on success
        loadingAttempts = 0;
        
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
        // Clean the CSV data
        const cleanedData = csvData.trim();
        if (!cleanedData) {
            console.log('Empty CSV data received');
            return [];
        }

        const lines = cleanedData.split('\n').filter(line => line.trim());
        
        if (lines.length < 2) {
            console.log('Insufficient data in CSV (need header + at least 1 row)');
            return [];
        }

        // Get headers from first line
        const headers = parseCSVLine(lines[0]);
        console.log('CSV Headers detected:', headers);
        
        const participants = [];
        
        // Process each data row (skip header)
        for (let i = 1; i < lines.length; i++) {
            const values = parseCSVLine(lines[i]);
            
            // Skip empty rows
            if (values.length === 0 || values.every(val => !val || !val.trim())) {
                continue;
            }
            
            const participant = {};
            
            // Map headers to values
            headers.forEach((header, index) => {
                const cleanHeader = header.trim();
                const value = values[index] ? values[index].trim() : '';
                participant[cleanHeader] = value;
            });
            
            // Validate that participant has at least a name
            const nameFields = [
                participant['Student Name'], 
                participant['Name'], 
                participant['Full Name'],
                participant['Participant Name']
            ];
            
            const hasValidName = nameFields.some(name => name && name.trim());
            
            if (hasValidName || Object.values(participant).some(val => val && val.trim())) {
                participants.push(participant);
                console.log(`Added participant ${participants.length}:`, participant);
            }
        }
        
        console.log(`Successfully parsed ${participants.length} participants from ${lines.length - 1} data rows`);
        return participants;
        
    } catch (error) {
        console.error('Error parsing CSV data:', error);
        console.error('CSV data that caused error:', csvData.substring(0, 500));
        return [];
    }
}

/**
 * Parse a single CSV line handling quoted values and commas
 */
function parseCSVLine(line) {
    const result = [];
    let current = '';
    let inQuotes = false;
    let i = 0;
    
    while (i < line.length) {
        const char = line[i];
        
        if (char === '"') {
            if (inQuotes && line[i + 1] === '"') {
                // Handle escaped quotes
                current += '"';
                i += 2;
                continue;
            } else {
                // Toggle quote mode
                inQuotes = !inQuotes;
            }
        } else if (char === ',' && !inQuotes) {
            // Found field separator
            result.push(current.trim());
            current = '';
        } else {
            current += char;
        }
        
        i++;
    }
    
    // Add the last field
    result.push(current.trim());
    
    return result.map(field => {
        // Remove surrounding quotes if present
        if (field.startsWith('"') && field.endsWith('"')) {
            return field.slice(1, -1);
        }
        return field;
    });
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
            <p>Showing latest ${Math.min(participants.length, 2)} applicant${Math.min(participants.length, 2) !== 1 ? 's' : ''}</p>
        </div>
    `;
    participantsContainer.appendChild(countHeader);
    
    // Display maximum 2 participants (latest first - reverse the order)
    const displayParticipants = participants.slice(-2).reverse();
    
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
    card.style.animationDelay = `${index * 0.2}s`;
    
    // Extract participant information with flexible field mapping
    const possibleNameFields = [
        'Student Name', 'Name', 'Full Name', 'Participant Name', 
        'Your Name', 'Enter your name', 'Enter your full name'
    ];
    
    const possibleBranchFields = [
        'Branch/Department', 'Branch', 'Department', 'Course', 
        'Your Branch', 'Select your branch', 'Branch/Stream'
    ];
    
    const possibleEmailFields = [
        'Email ID', 'Email', 'Email Address', 'Your Email', 
        'Enter your email', 'Email Id'
    ];
    
    const possibleMobileFields = [
        'Mobile Number', 'Mobile', 'Phone', 'Phone Number', 
        'Contact Number', 'Your Mobile', 'Mobile No'
    ];
    
    const possibleYearFields = [
        'Year of Study', 'Year', 'Academic Year', 'Current Year', 
        'Your Year', 'Select your year'
    ];
    
    const possibleLinkedInFields = [
        'LinkedIn Profile', 'LinkedIn', 'LinkedIn URL', 'LinkedIn Link', 
        'Your LinkedIn', 'LinkedIn Profile URL'
    ];
    
    // Find the actual field values
    const name = findFieldValue(participant, possibleNameFields) || 'Anonymous';
    const branch = findFieldValue(participant, possibleBranchFields) || 'N/A';
    const email = findFieldValue(participant, possibleEmailFields) || '';
    const mobile = findFieldValue(participant, possibleMobileFields) || '';
    const year = findFieldValue(participant, possibleYearFields) || '';
    const linkedin = findFieldValue(participant, possibleLinkedInFields) || '';
    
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
            <div class="detail-item">
                <strong>LinkedIn:</strong>
                <span>${linkedin && isValidURL(linkedin) ? `<a href="${escapeHTML(linkedin)}" target="_blank" style="color: #0077b5; text-decoration: none;">${escapeHTML(linkedin)}</a>` : 'N/A'}</span>
            </div>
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
 * Find field value from participant data using possible field names
 */
function findFieldValue(participant, possibleFields) {
    for (const field of possibleFields) {
        if (participant[field] && participant[field].trim()) {
            return participant[field].trim();
        }
    }
    return '';
}

/**
 * Escape HTML to prevent XSS
 */
function escapeHTML(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

/**
 * Validate URL format
 */
function isValidURL(string) {
    try {
        new URL(string);
        return true;
    } catch (_) {
        // Try with https:// prefix if it doesn't start with protocol
        if (!string.startsWith('http://') && !string.startsWith('https://')) {
            try {
                new URL('https://' + string);
                return true;
            } catch (_) {
                return false;
            }
        }
        return false;
    }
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
                Fetching real-time data from Google Forms responses...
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
            <button onclick="loadParticipantsData()" class="apply-btn refresh-btn" style="margin-top: 1rem;">
                <i class="fas fa-refresh"></i>
                Refresh Data
            </button>
            <div style="margin-top: 1rem; padding: 1rem; background: #e8f4f8; border-radius: 8px; font-size: 0.9rem; color: #2c3e50;">
                <strong>💡 Running locally?</strong><br>
                For best results, serve this page through a web server or upload to online hosting. 
                Local file access may have restrictions when fetching external data.
            </div>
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
    let technicalDetails = error.message;
    
    if (error.message.includes('404') || error.message.includes('Not Found')) {
        errorMessage = 'Google Sheets data not found.';
        suggestion = 'The spreadsheet may not be published or the URL may be incorrect.';
    } else if (error.message.includes('403') || error.message.includes('Forbidden')) {
        errorMessage = 'Access denied to Google Sheets data.';
        suggestion = 'Please ensure the spreadsheet is published publicly with link sharing enabled.';
    } else if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
        errorMessage = 'Network connection error.';
        suggestion = 'Please check your internet connection or try again later. If running locally, try opening this page on a web server.';
    } else if (error.message.includes('CORS') || error.message.includes('Cross-origin')) {
        errorMessage = 'Cross-origin request blocked.';
        suggestion = 'This is common when running files locally. Try opening the page through a web server or online hosting.';
    } else if (error.message.includes('Both direct and proxy access failed')) {
        errorMessage = 'Unable to access participant data.';
        suggestion = 'Both direct access and proxy failed. Please ensure you have an active internet connection and try again later.';
    }
    
    participantsContainer.innerHTML = `
        <div class="error-message">
            <i class="fas fa-exclamation-triangle"></i>
            <strong>${errorMessage}</strong>
            <p>${suggestion}</p>
            <details style="margin-top: 1rem; text-align: left;">
                <summary style="cursor: pointer; color: #7f8c8d;">Technical Details</summary>
                <p style="font-size: 0.85rem; margin-top: 0.5rem; font-family: monospace; background: #f8f9fa; padding: 0.5rem; border-radius: 5px;">
                    ${technicalDetails}
                </p>
            </details>
            ${loadingAttempts < MAX_LOADING_ATTEMPTS ? `
                <button onclick="loadParticipantsData()" class="apply-btn refresh-btn" style="margin-top: 1rem;">
                    <i class="fas fa-refresh"></i>
                    Try Again (${loadingAttempts}/${MAX_LOADING_ATTEMPTS})
                </button>
            ` : `
                <p style="font-size: 0.9rem; color: #e74c3c; margin-top: 1rem;">
                    Maximum retry attempts reached. Please refresh the page or check back later.
                </p>
                <button onclick="window.location.reload()" class="apply-btn" style="margin-top: 1rem;">
                    <i class="fas fa-redo"></i>
                    Refresh Page
                </button>
            `}
            <div style="margin-top: 1rem; padding: 1rem; background: #fff3cd; border: 1px solid #ffeaa7; border-radius: 8px; font-size: 0.9rem; color: #856404;">
                <strong>💡 Troubleshooting Tips:</strong><br>
                • If running locally, try opening through a web server (like Live Server in VS Code)<br>
                • Check if you have an active internet connection<br>
                • Ensure the Google Sheets document is published publicly<br>
                • Try refreshing the page or clearing browser cache
            </div>
        </div>
    `;
}

/**
 * Refresh participants data if needed
 */
function refreshParticipantsIfNeeded() {
    // Check if data is older than 2 minutes or if we have no data
    const lastLoadTime = localStorage.getItem('lastParticipantsLoad');
    const now = new Date().getTime();
    const twoMinutes = 2 * 60 * 1000;
    
    if (!lastLoadTime || (now - parseInt(lastLoadTime)) > twoMinutes || participantsData.length === 0) {
        console.log('Refreshing participants data due to age or empty data...');
        loadParticipantsData();
        localStorage.setItem('lastParticipantsLoad', now.toString());
    } else {
        console.log('Using cached participants data (still fresh)');
    }
}

/**
 * Track user interactions for analytics (placeholder)
 */
function trackUserInteraction(event, data) {
    console.log(`User interaction: ${event}`, data);
    // This could be expanded to send analytics data to a service
}

/**
 * Auto-refresh data every 5 minutes when on the apply tab
 */
setInterval(function() {
    const activeTab = document.querySelector('.tab-pane.active');
    if (activeTab && activeTab.id === 'apply') {
        console.log('Auto-refreshing participants data...');
        loadParticipantsData();
    }
}, 5 * 60 * 1000); // 5 minutes

// Expose functions globally for debugging
window.loadParticipantsData = loadParticipantsData;
window.participantsData = participantsData;
