# Ideathon 3.0 Event Page

## Overview

This is a single-page web application for the Ideathon 3.0 event organized by the Yuktikula Club at G.L. Bajaj Institute of Technology and Management. The application serves as an event landing page that provides information about the competition, displays participant registrations, and allows new applicants to apply. The event focuses on innovation in AI, Data Science, Web Development, Automation, and Tech for Social Good, with teams of 3 members competing for recognition.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Single Page Application (SPA)**: Built with vanilla HTML, CSS, and JavaScript using a tab-based navigation system
- **Component Structure**: Four main sections (HOME, Ideathon 3.0, Apply, Contact Us) implemented as tab panes with smooth transitions
- **Responsive Design**: Mobile-first approach with flexible layouts and modern CSS techniques including gradients and flexbox
- **Interactive Elements**: Dynamic tab switching, smooth animations, and real-time data loading feedback

### Data Integration Pattern
- **External Data Source**: Google Sheets integration via CSV export URL for participant data
- **Real-time Updates**: Automatic data refresh when users navigate to the Apply tab
- **Error Handling**: Retry mechanism with maximum attempt limits and graceful degradation
- **Data Processing**: Client-side CSV parsing and rendering of participant information as cards

### User Interface Design
- **Modern Styling**: Gradient backgrounds, card-based layouts, and Font Awesome icons
- **Navigation System**: Tab-based interface with active state management and visual feedback
- **Content Organization**: Logical separation of event information, registration details, and contact information
- **Visual Hierarchy**: Clear typography scales and color schemes for optimal readability

### Event Management Features
- **Registration Display**: Dynamic participant cards showing team details and LinkedIn profiles
- **Application Integration**: QR code and direct links to Google Forms for easy registration
- **Event Information**: Comprehensive details about venue, dates, rules, and past winners
- **Contact System**: Easy access to club and event coordinator information

## External Dependencies

### Third-party Services
- **Google Forms**: Handles participant registration and data collection
- **Google Sheets**: Serves as the backend database via CSV export functionality
- **Font Awesome**: Provides iconography throughout the interface

### External Libraries
- **Font Awesome 6.0.0**: Icon library loaded via CDN for consistent visual elements

### API Integrations
- **Google Sheets CSV API**: Real-time data fetching from published spreadsheet for participant information display

### Static Assets
- Custom CSS for styling and responsive design
- JavaScript for dynamic functionality and data management
- HTML structure with semantic markup and accessibility considerations