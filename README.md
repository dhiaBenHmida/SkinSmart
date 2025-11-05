# SkinSmart - Intelligent Skincare Recommendation System

A comprehensive web-based platform that combines interactive surveys, real-time facial analysis, and intelligent product recommendations to deliver personalized skincare solutions. Built with React, TypeScript, and PHP backend with MySQL database.

## Overview

SkinSmart is an intelligent skincare recommendation system that leverages advanced facial detection technology and comprehensive surveys to provide personalized skincare product recommendations. The platform features a complete admin dashboard for product management, order tracking, and customer data analytics.

## Key Features

### Client-Side Features
- **Interactive Multi-Step Survey**: Dynamic questionnaire system with conditional logic and progress tracking
- **Real-Time Camera Integration**: Live facial capture with quality validation using face detection models
- **Smart Recommendation Engine**: Algorithm-based product matching based on survey responses and skin analysis
- **Shopping Cart & Checkout**: Complete e-commerce functionality with order management
- **Export & Share Results**: Generate PDF reports and share recommendations via email
- **Offline Support**: Progressive Web App (PWA) capabilities with service worker implementation
- **Multi-language Support**: i18next integration for internationalization

### Admin Features
- **Product Management**: CRUD operations for skincare products with image upload and categorization
- **Order Management**: Track customer orders, update statuses, and manage fulfillment
- **Survey Builder**: Dynamic question management with conditional logic and validation rules
- **Analytics Dashboard**: Comprehensive metrics tracking with A/B testing support and heatmap visualization
- **Diagnosis Management**: Review and manage customer skin analysis results
- **Email Template System**: Customizable email templates for order confirmations and recommendations

### Technical Features
- **Face Detection**: TensorFlow.js powered facial landmark detection with 468 3D points
- **Local Database**: IndexedDB for client-side data persistence and offline functionality
- **A/B Testing Framework**: Built-in experimentation platform for UI/UX optimization
- **Heatmap Tracking**: User interaction tracking and visualization for UX insights
- **RESTful API**: PHP backend with secure endpoints for data management
- **Responsive Design**: Mobile-first approach with optimized layouts for all devices

## Technology Stack

### Frontend
- **React** - UI framework with TypeScript for type safety
- **Vite** - Fast build tool and development server
- **Material-UI** - Component library for consistent design
- **TensorFlow.js** - Face detection and landmark analysis
- **Context API** - State management for auth, cart, and prescriptions
- **React Router** - Client-side routing
- **html2canvas & jsPDF** - Export functionality for PDF generation
- **i18next** - Internationalization framework

### Backend
- **PHP** - Server-side scripting with RESTful API architecture
- **MySQL** - Relational database for data persistence
- **PHPMailer** - Email sending with SMTP support
- **Composer** - PHP dependency management

### Storage
- **IndexedDB** - Client-side database for offline support
- **LocalStorage** - Session management and user preferences
- **MySQL** - Server-side relational database

## Project Structure

```
SkinSmart/
├── src/
│   ├── components/          # React components
│   │   ├── AnalyticsDashboard.tsx
│   │   ├── DiagnosisManager.tsx
│   │   ├── EnhancedCameraCapture.tsx
│   │   ├── OrderManager.tsx
│   │   ├── ProductManager.tsx
│   │   ├── RecommendationResults.tsx
│   │   └── ShoppingCart.tsx
│   ├── contexts/            # React context providers
│   │   ├── AuthContext.tsx
│   │   ├── CartContext.tsx
│   │   └── PrescriptionContext.tsx
│   ├── pages/              # Main application pages
│   │   ├── AdminPage.tsx
│   │   ├── LandingPage.tsx
│   │   ├── LoginPage.tsx
│   │   └── SurveyPage.tsx
│   ├── services/           # API and data services
│   │   ├── DatabaseService.ts
│   │   ├── DiagnosisService.ts
│   │   ├── EmailService.ts
│   │   └── ImportService.ts
│   ├── hooks/              # Custom React hooks
│   │   ├── useABTesting.ts
│   │   ├── useAnalytics.tsx
│   │   └── useHeatmapTracking.ts
│   └── types/              # TypeScript type definitions
├── api/                    # PHP backend
│   ├── config.php         # Database configuration
│   ├── email.php          # Email API endpoint
│   ├── products.php       # Product management
│   ├── orders.php         # Order management
│   ├── diagnoses.php      # Diagnosis management
│   ├── questions.php      # Survey management
│   ├── analytics.php      # Analytics tracking
│   └── schema.sql         # Database schema
├── public/
│   ├── models/            # TensorFlow.js face detection models
│   └── manifest.json      # PWA configuration
└── config/
    └── config.php         # Application configuration
```

## Installation

### Prerequisites
- Node.js (v16 or higher)
- PHP (v7.4 or higher)
- MySQL (v5.7 or higher)
- Composer (for PHP dependencies)

### Frontend Setup

1. Clone the repository:
```bash
git clone https://github.com/dhiaBenHmida/SkinSmart.git
cd SkinSmart
```

2. Install dependencies:
```bash
npm install
```

3. Create environment file:
```bash
cp .env.example .env
```

4. Start development server:
```bash
npm run dev
```

### Backend Setup

1. Navigate to the API directory:
```bash
cd api
```

2. Install PHP dependencies:
```bash
composer install
```

3. Configure environment variables in `.env`:
```env
# Database Configuration
DB_HOST=localhost
DB_PORT=3306
DB_USERNAME=your_username
DB_PASSWORD=your_password
DB_DATABASE=skinsmart_db

# SMTP Configuration
SMTP_HOST=smtp.office365.com
SMTP_PORT=587
SMTP_USERNAME=your_email@example.com
SMTP_PASSWORD=your_password

# Application Configuration
ALLOWED_ORIGINS=http://localhost:3000
FROM_EMAIL=noreply@example.com
FROM_NAME=SkinSmart Survey
```

4. Import database schema:
```bash
mysql -u your_username -p skinsmart_db < api/schema.sql
```

5. Configure your web server (Apache/Nginx) to serve the PHP files from the `api` directory.

## Environment Variables

### Database Configuration
- `DB_HOST` - Database host (default: localhost)
- `DB_PORT` - Database port (default: 3306)
- `DB_USERNAME` - Database username
- `DB_PASSWORD` - Database password
- `DB_DATABASE` - Database name

### SMTP Email Configuration
- `SMTP_HOST` - Primary SMTP server (e.g., smtp.office365.com)
- `SMTP_HOST_FALLBACK` - Fallback SMTP server (e.g., smtp.hostinger.com)
- `SMTP_PORT` - SMTP port (default: 587)
- `SMTP_USERNAME` - Email account username
- `SMTP_PASSWORD` - Email account password

### Application Configuration
- `ALLOWED_ORIGINS` - Comma-separated list of allowed CORS origins
- `FROM_EMAIL` - Default sender email address
- `FROM_NAME` - Default sender name
- `ENVIRONMENT` - Environment mode (development/production)
- `TIMEZONE` - Application timezone (default: UTC)

## Usage

### For Customers

1. **Take the Survey**: Complete the interactive questionnaire about skin type, concerns, and preferences
2. **Capture Photo**: Use the camera feature to take a clear facial photo with quality validation
3. **Review Recommendations**: Receive personalized product recommendations based on your profile
4. **Shop Products**: Add recommended products to cart and complete checkout
5. **Export Results**: Download your personalized skincare plan as a PDF

### For Administrators

1. **Login**: Access the admin panel with credentials
2. **Manage Products**: Add, edit, or remove skincare products from the catalog
3. **Process Orders**: View and update order statuses, manage fulfillment
4. **Review Analytics**: Monitor user engagement, conversion rates, and A/B test results
5. **Manage Survey**: Configure questions, validation rules, and conditional logic
6. **Track Diagnoses**: Review customer skin analysis results and recommendations

## API Endpoints

### Products
- `GET /api/products.php` - Retrieve all products
- `POST /api/products.php` - Create new product
- `PUT /api/products.php` - Update existing product
- `DELETE /api/products.php` - Delete product

### Orders
- `GET /api/orders.php` - Retrieve all orders
- `POST /api/orders.php` - Create new order
- `PUT /api/orders.php` - Update order status

### Diagnoses
- `GET /api/diagnoses.php` - Retrieve all diagnoses
- `POST /api/diagnoses.php` - Create new diagnosis

### Email
- `POST /api/email.php` - Send email via SMTP

### Analytics
- `POST /api/analytics.php` - Track analytics events

## Face Detection Models

The application uses TensorFlow.js face detection models stored in `public/models/face_detection/`:
- `model.json` - Model architecture
- `group1-shard1of2.bin` - Model weights (part 1)
- `group1-shard2of2.bin` - Model weights (part 2)

These models are loaded at runtime for real-time facial landmark detection.

## Development

### Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run preview` - Preview production build
- `npm run lint` - Run ESLint

### Building for Production

```bash
npm run build
```

The optimized production build will be created in the `dist` directory.

## Security Considerations

- All sensitive credentials are stored in environment variables
- CORS configuration restricts access to allowed origins only
- SQL injection prevention through parameterized queries
- Input validation on both client and server side
- HTTPS recommended for production deployment
- Session management with secure cookies
- XSS protection headers enabled

## Browser Support

- Chrome/Edge (latest 2 versions)
- Firefox (latest 2 versions)
- Safari (latest 2 versions)
- Mobile browsers (iOS Safari, Chrome Mobile)

## License

MIT License - see LICENSE file for details

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## Author

Mohamed Dhia BEN HMIDA

## Acknowledgments

- TensorFlow.js team for face detection models
- Material-UI team for the component library
- React community for excellent ecosystem tools

