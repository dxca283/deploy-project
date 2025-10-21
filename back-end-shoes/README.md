# Project Setup Guide

This project requires environment variables for authentication, payment, email, and other integrations. Below are the steps to set up the environment and run the application.

---

## 1. Clone the Repository

```bash
git clone https://github.com/your-repo/your-project.git
cd your-project
```

---

## 2. Install Dependencies

```bash
npm install
```

---

## 3. Configure Environment Variables

Create a `.env` file in the root directory of the project and copy the following content:

```env
# Server
PORT=5500

# Environment
NODE_ENV="development"

# JWT Authentication
JWT_SECRET="your_jwt_secret"
JWT_EXPIRES_IN="15m"

# Arcjet
ARCJET_KEY="your_arcjet_key"
ARCJET_ENV="development"

# PayPal
PAYPAL_CLIENT="your_paypal_client_id"
PAYPAL_SECRET="your_paypal_secret"
PAYPAL_API="https://api-m.sandbox.paypal.com"
PAYMENT_CURRENCY="USD"

# Nodemailer
EMAIL_PASSWORD="your_email_app_password"

# Frontend
FRONTEND_URL="http://localhost:5173"

# Session
SESSION_SECRET="your_session_secret"

# Cloudinary
CLOUD_NAME="your_cloud_name"
CLOUD_KEY="your_cloud_api_key"
CLOUD_SECRET="your_cloud_api_secret"

#DATABASE_URL
DATABASE_URL="mysql://root:your_password@your_host:your_port/railway"
```

> ⚠️ Replace all `"your_..."` values with actual credentials.

---

## 4. Run the Project

### Development

```bash
npm run dev
```

### Production

```bash
npm start
```

---

## 5. Notes

* **JWT** is used for authentication (short expiry for security).
* **PayPal** sandbox API is set by default. For production, update the `PAYPAL_API` endpoint.
* **Email** requires an application password if using Gmail.
* **Cloudinary** is used for image storage and delivery.

---

## 6. Frontend Integration

Ensure your frontend `.env` points to the correct backend URL (e.g., `http://localhost:5500` or production URL).
