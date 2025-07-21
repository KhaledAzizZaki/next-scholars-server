# NextScholars - Scholarship Management System

## Overview

NextScholars is a full-stack scholarship management platform where users can explore, apply for scholarships, make payments, and submit reviews. Admins and moderators have access to manage scholarships, users, and applications.

## Tech Stack

### Backend

- **Node.js** with **Express.js**
- **MongoDB** (with native driver)
- **JWT (jsonwebtoken)** for authentication
- **Stripe** for payment integration
- **CORS** and **dotenv** for environment and cross-origin handling

### Frontend

- React.js (Vite)
- Axios

## Installation

1. Clone the repository
2. Run `npm install` in the root backend directory
3. Create a `.env` file with:

   ```env
   MONGODB_URI=your_mongodb_uri
   STRIPE_SECRET_KEY=your_stripe_secret
   JWT_SECRET_KEY=your_jwt_secret
   ```

4. Start the server with `node index.js`

---

## API Endpoints

### Root

- `GET /` - Health check endpoint

### Authentication

- `POST /jwt` - Generate JWT token `{ email }`

### Users

- `POST /users` - Register a new user
- `GET /users/:email` - Get single user by email
- `GET /users?role=user/moderator/admin` - Get all users (by role)
- `PATCH /users/role/:id` - Change user role `{ role }`
- `DELETE /users/:id` - Delete user

### Scholarships

- `POST /scholarships` - Create a new scholarship
- `GET /scholarships` - Get all scholarships
- `GET /allScholarships?search=&page=1&limit=6` - Paginated search
- `GET /scholarships/details/:id` - Get single scholarship by ID (requires JWT)

### Applications

- `POST /appliedScholarships` - Apply to a scholarship
- `GET /appliedScholarships/user/:email` - Get all applications by user (requires JWT)
- `GET /allAppliedScholarships` - Get all applications (admin only - JWT required)
- `PATCH /appliedScholarships/:id` - Update an application (status, etc.)
- `PATCH /applications/status/:id` - Update application status `{ status }`
- `DELETE /appliedScholarships/cancel/:id` - Cancel/delete an application

### Payments

- `POST /create-payment-intent` - Create Stripe payment intent `{ amount }`

### Reviews

- `POST /reviews` - Submit a new review
- `GET /reviews` - Get all reviews (requires JWT)
- `GET /reviews/user/:email` - Get reviews by user (requires JWT)
- `GET /reviews/:id` - Get average rating for a scholarship
- `GET /scholarship-reviews/:id` - Get all reviews for a scholarship
- `PATCH /reviews/:id` - Update review
- `DELETE /reviews/:id` - Delete review

---
