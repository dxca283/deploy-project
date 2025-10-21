import prisma from "../database/db_conn.js";
import { sendVerifyAccountEmail } from "./send-email.js";
import { JWT_VERIFY_SECRET } from "../config/env.js";
import jwt from 'jsonwebtoken';

const generateVerifyToken = (userId) => {
  return jwt.sign({ userId }, JWT_VERIFY_SECRET, {
    expiresIn: "24h",
  });
};

const generateAndSendVerifyToken = async (user) => {
  const token = generateVerifyToken(user.id);
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

  // Lưu token vào DB
  await prisma.users.update({
    where: { id: user.id },
    data: {
      verify_token: token,
      verify_token_expires: expiresAt,
      is_verified: false, // luôn reset verify khi tạo token mới
    },
  });

  // Gửi email xác thực
  await sendVerifyAccountEmail({
    to: user.email,
    userName: user.username,
    token,
  });
};

export default generateAndSendVerifyToken;