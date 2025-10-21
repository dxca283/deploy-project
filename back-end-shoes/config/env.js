import { config } from "dotenv";

config({ path: `.env.${process.env.NODE_ENV || "development"}.local` });

export const {
  PORT,
  NODE_ENV,
  JWT_SECRET,
  JWT_EXPIRES_IN,
  ARCJET_KEY,
  ARCJET_ENV,
  PAYPAL_CLIENT,
  PAYPAL_SECRET,
  PAYPAL_API,
  PAYMENT_CURRENCY,
  EMAIL_PASSWORD,
  FRONTEND_URL,
  SESSION_SECRET,
  CLOUD_NAME,
  CLOUD_KEY,
  CLOUD_SECRET,
  API_URL,
  JWT_VERIFY_SECRET,
  BACKEND_URL
} = process.env;
