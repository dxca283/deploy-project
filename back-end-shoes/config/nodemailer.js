import nodemailer from "nodemailer";
import sgTransport from "nodemailer-sendgrid-transport";

// Lấy API Key từ environment variable (Railway, local .env)
const transporter = nodemailer.createTransport(
  sgTransport({
    auth: {
      api_key: process.env.SENDGRID_API_KEY, // set trên Railway
    },
  })
);

// email gửi đi
export const accountEmail = "voduchuy3010@gmail.com"; // email xác thực trên SendGrid

export default transporter;
