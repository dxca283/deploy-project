import { emailTemplates } from "./email-template.js";
import transporter, { accountEmail } from "../config/nodemailer.js";
import dayjs from "dayjs";
import { FRONTEND_URL } from "../config/env.js";

export const sendResetPasswordEmail = async ({ to, userName, token }) => {
  if (!to || !userName || !token) {
    throw new Error("Missing required parameters");
  }

  // Link reset (frontend sẽ đọc token từ query string)
  const resetLink = `${FRONTEND_URL}/reset-password?token=${encodeURIComponent(
    token
  )}`;
  const expiresAt = dayjs().add(15, "minute").format("HH:mm, DD/MM/YYYY");

  // Lấy template email reset password
  const template = emailTemplates.resetPassword;
  const subject = template.generateSubject({ userName });
  const message = template.generateBody({ userName, resetLink, expiresAt });

  const mailOptions = {
    from: accountEmail,
    to,
    subject,
    html: message,
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log("Accepted recipients:", info.accepted);
    console.log("Rejected recipients:", info.rejected);
    console.log("MessageId:", info.messageId);

    return info;
  } catch (error) {
    console.error(" Error sending reset email:", error);
    throw error;
  }
};

export const sendVerifyAccountEmail = async ({ to, userName, token }) => {
  if (!to || !userName || !token) {
    throw new Error("Missing required parameters for verification email");
  }

  const verifyLink = `${FRONTEND_URL}/verify-account?token=${encodeURIComponent(token)}`;
  const expiresAt = dayjs().add(24, "hour").format("HH:mm, DD/MM/YYYY"); // link 24h

  const template = emailTemplates.verifyAccount;
  const subject = template.generateSubject({ userName });
  const message = template.generateBody({ userName, verifyLink, expiresAt });

  const mailOptions = {
    from: accountEmail,
    to,
    subject,
    html: message,
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log("Verify email sent:", info.messageId);
    return info;
  } catch (error) {
    console.error("Error sending verification email:", error);
    throw error;
  }
};

export const sendOrderSuccessEmail = async ({ to, userName, order }) => {
  if (!to || !userName || !order) {
    throw new Error("Missing required parameters for order success email");
  }

  // Ngày đặt hàng
  const orderDate = dayjs(order.created_at).format("HH:mm, DD/MM/YYYY");

  // Render items thành dạng text liệt kê
  const itemsText = order.order_items
    .map(
      (i) =>
        `- ${i.products?.name || "N/A"} | Size: ${
          i.sizes?.size_label || "-"
        } | Số lượng: ${i.quantity} | Giá: ${Number(i.price).toLocaleString()} VND`
    )
    .join("\n");

  const template = emailTemplates.orderSuccess;
  const subject = template.generateSubject({ userName, orderId: order.id });
  const message = template.generateBody({
    userName,
    orderId: order.id,
    orderDate,
    itemsHtml: `<pre>${itemsText}</pre>`, // Dùng pre để giữ format text
    total: Number(order.total_amount).toLocaleString(),
  });

  const mailOptions = {
    from: accountEmail,
    to,
    subject,
    html: message,
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log(`✅ Order success email sent to ${to} (Order #${order.id})`);
    return info;
  } catch (error) {
    console.error("❌ Error sending order success email:", error);
    throw error;
  }
};

