# Tarkhineh Backend

Tarkhineh Backend is a RESTful API for a multi-branch restaurant ordering
platform. It provides the API layer for authentication, user profiles,
restaurant branches, menus, cart management, checkout, payments, order
tracking, and admin operations.

## Features

### Customer Features

- Phone-based OTP authentication
- Access and refresh token authentication using HTTP-only cookies
- User profile and address management
- Browse categories, branches, and products
- Product search and slug-based product details
- Product likes and ratings
- Cart management and coupon handling
- Courier delivery and in-person pickup checkout
- Payment and order tracking

### Admin Features

- Role-based access control for admin routes
- Dashboard summary data
- Product management with image upload support
- Category management and category reordering
- Branch management with image upload support
- Coupon management
- User management
- Payment and order-status management

## Tech Stack

- Node.js
- Express.js
- MongoDB and Mongoose
- JWT authentication
- Joi validation
- Axios
- Multer for file uploads
- Cookie Parser
- CORS
- Express Rate Limit
- HTTP Errors
- Moment Jalali

## Project Structure

```text
app/
├── http/
│   ├── controllers/   # Request handlers and business operations
│   ├── middlewares/   # Authentication and permission guards
│   └── validators/    # Joi request schemas
├── models/            # Mongoose models
├── router/            # Public and admin API routes
└── server.js          # Express application configuration
utils/
├── constants.js       # Shared application constants
├── functions.js       # Shared server utilities
├── multer.js          # Upload configurations
└── normalizeDigits.js # Localized digit normalization
index.js               # Application entry point
```

## API Overview

All API routes are served under the `/api` prefix.

- `/api/user` — authentication, profile, and addresses
- `/api/product` — product listing, details, likes, and ratings
- `/api/category` — category listing and details
- `/api/branch` — branch listing and details
- `/api/cart` — authenticated cart and coupon operations
- `/api/payment` — authenticated checkout and payment operations
- `/api/admin` — authenticated admin management operations

Admin endpoints require an authenticated user with the appropriate admin role.

## Getting Started

### Prerequisites

- Node.js
- MongoDB
- Access to the OTP provider when phone authentication is enabled

### Installation

```bash
npm install
```

Create a `.env` file based on `.env.example` and configure the database,
frontend origin, cookie settings, and token secrets.

### Development

```bash
npm run dev
```

The API runs on port `5050` by default.

### Production

```bash
npm start
```

## Available Scripts

```bash
npm run dev
npm start
```

## Related Repositories

- [Tarkhineh Frontend](https://github.com/HadiKia/tarkhineh)
- [Tarkhineh Backend](https://github.com/HadiKia/tarkhineh-backend)
