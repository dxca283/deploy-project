import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import {
  JWT_SECRET,
  JWT_EXPIRES_IN,
  JWT_VERIFY_SECRET,
} from "../config/env.js";
import prisma from "../database/db_conn.js";
import { sendResetPasswordEmail } from "../utils/send-email.js";
import generateAndSendVerifyToken from "../utils/generateAndVerifyToken.js";

export const signUp = async (req, res) => {
  const { username, password, full_name, email, phone, address, role } =
    req.body;

  if (!username || !password || !email) {
    return res
      .status(400)
      .json({ message: "Username, password và email là bắt buộc" });
  }

  try {
    console.log("Sign-up payload:", req.body);

    // 1. Kiểm tra username hoặc email đã tồn tại chưa
    const existingUser = await prisma.users.findFirst({
      where: {
        OR: [{ email: email }, { username: username }],
      },
    });

    if (existingUser) {
      return res
        .status(400)
        .json({ message: "Email hoặc username đã được đăng ký trước đó" });
    }

    // 2. Lấy role
    const roleName = role || "customer";
    const roleRecord = await prisma.roles.findUnique({
      where: { name: roleName },
    });

    if (!roleRecord) {
      console.error("Role not found:", roleName);
      return res
        .status(400)
        .json({ message: `Role '${roleName}' không tồn tại` });
    }

    // 3. Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // 4. Tạo user mới
    const newUser = await prisma.users.create({
      data: {
        username,
        password_hash: hashedPassword,
        full_name: full_name || null,
        email: email,
        phone: phone || null,
        address: address || null,
        role_id: roleRecord.id,
        is_verified: false,
        password_expires_at: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
      },
    });

    await generateAndSendVerifyToken(newUser);

    res.status(201).json({
      message: "User created successfully",
      userId: newUser.id,
    });
  } catch (error) {
    console.error("Error during sign-up:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const verifyAccount = async (req, res) => {
  const { token } = req.query;

  if (!token) {
    return res.status(400).json({ message: "Thiếu token xác thực" });
  }

  try {
    // Kiểm tra JWT hợp lệ
    const payload = jwt.verify(token, JWT_VERIFY_SECRET);
    const userId = payload.userId;

    // Lấy user từ DB
    const user = await prisma.users.findUnique({
      where: { id: userId },
    });

    if (!user) {
      return res.status(404).json({ message: "User không tồn tại" });
    }

    // So token với token lưu trong DB
    if (user.verify_token !== token) {
      return res.status(400).json({ message: "Xác nhận đã hết hạn" });
    }

    // Token hợp lệ → xác thực user và xóa token trong DB
    await prisma.users.update({
      where: { id: userId },
      data: {
        is_verified: true,
        verify_token: null,
        verify_token_expires: null,
      },
    });

    res.status(200).json({ message: "Xác thực tài khoản thành công" });
  } catch (error) {
    console.error("Verify error:", error);
    res.status(400).json({ message: "Token không hợp lệ hoặc đã hết hạn" });
  }
};

export const resendVerifyEmail = async (req, res) => {
  const { email } = req.body;

  if (!email) return res.status(400).json({ message: "Email là bắt buộc" });

  try {
    const user = await prisma.users.findUnique({ where: { email } });

    if (!user) return res.status(404).json({ message: "User không tồn tại" });
    if (user.is_verified)
      return res.status(400).json({ message: "User đã xác thực" });

    await generateAndSendVerifyToken(user);

    res.status(200).json({ message: "Email xác thực đã được gửi lại" });
  } catch (err) {
    console.error("Resend verify email error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
};

const MAX_ATTEMPTS = 5;
const LOCK_TIME = 15 * 60 * 1000;
export const signIn = async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res
        .status(400)
        .json({ message: "Username and password are required" });
    }

    const user = await prisma.users.findUnique({
      where: { username },
      select: {
        id: true,
        username: true,
        full_name: true,
        address: true,
        phone: true,
        role_id: true,
        roles: { select: { name: true, rights: true } },
        password_hash: true,
        is_verified: true,
        failed_attempts: true,
        lock_until: true,
      },
    });

    if (!user) {
      return res.status(401).json({ message: "Invalid username or password" });
    }
     if (!user.is_verified) {
      return res.status(403).json({
        message: "Vui lòng xác thực email trước khi đăng nhập",
      });
    }
    

    //Check nếu tài khoản đang bị khóa
    if (user.lock_until && new Date() < user.lock_until) {
      const minutesLeft = Math.ceil((user.lock_until - new Date()) / 60000);
      return res.status(403).json({
        message: `Tài khoản bị khóa, thử lại sau ${minutesLeft} phút`,
      });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password_hash);

    if (!isPasswordValid) {
      let failedAttempts = user.failed_attempts + 1;
      let lockUntil = null;

      if (failedAttempts >= MAX_ATTEMPTS) {
        failedAttempts = 0;
        lockUntil = new Date(Date.now() + LOCK_TIME);
      }

      await prisma.users.update({
        where: { id: user.id },
        data: { failed_attempts: failedAttempts, lock_until: lockUntil },
      });

      return res.status(401).json({ message: "Invalid username or password" });
    }

    //Nếu login đúng → reset số lần sai
    await prisma.users.update({
      where: { id: user.id },
      data: { failed_attempts: 0, lock_until: null },
    });
    if (user.password_expire_at && new Date() > user.password_expire_at) {
      return res.status(403).json({
        message: "Mật khẩu đã hết hạn, vui lòng đặt lại.",
      });
    }

    const token = jwt.sign(
      {
        id: user.id,
        name: user.full_name,
        username: user.username,
        role: user.roles.name,
      },
      JWT_SECRET,
      {
        expiresIn: JWT_EXPIRES_IN || "1d",
      }
    );

    res.status(200).json({
      message: "Sign-in successful",
      token,
      user: {
        id: user.id,
        username: user.username,
        full_name: user.full_name,
        address: user.address,
        phone: user.phone,
        role: user.roles?.name,
      },
    });
  } catch (error) {
    console.error("Error during sign-in:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

/*
//Sign up and sign out with session
export const signIn = async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res
        .status(400)
        .json({ message: "Username and password are required" });
    }

    const user = await prisma.users.findUnique({
      where: { username },
      select: {
        id: true,
        username: true,
        role_id: true,
        roles: { select: { name: true, rights: true } },
        password_hash: true,
        failed_attempts: true,
        lock_until: true,
      },
    });

    if (!user) {
      return res.status(401).json({ message: "Invalid username or password" });
    }

    // Check lock
    if (user.lock_until && new Date() < user.lock_until) {
      const minutesLeft = Math.ceil((user.lock_until - new Date()) / 60000);
      return res.status(403).json({
        message: `Tài khoản bị khóa, thử lại sau ${minutesLeft} phút`,
      });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password_hash);

    if (!isPasswordValid) {
      let failedAttempts = user.failed_attempts + 1;
      let lockUntil = null;

      if (failedAttempts >= MAX_ATTEMPTS) {
        failedAttempts = 0;
        lockUntil = new Date(Date.now() + LOCK_TIME);
      }

      await prisma.users.update({
        where: { id: user.id },
        data: { failed_attempts: failedAttempts, lock_until: lockUntil },
      });

      return res.status(401).json({ message: "Invalid username or password" });
    }

    // Reset fail count
    await prisma.users.update({
      where: { id: user.id },
      data: { failed_attempts: 0, lock_until: null },
    });

    // 🔑 Lưu thông tin user vào session
    req.session.user = {
      id: Number(user.id),
      username: user.username,
      role: user.roles?.name || null,
      rights: user.roles?.rights ? Number(user.roles.rights) : 0, // ép BigInt → Number
    };

    res.status(200).json({
      message: "Sign-in successful",
      user: { id: user.id, username: user.username, role: user.roles?.name },
    });
  } catch (error) {
    console.error("Error during sign-in:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const signOut = (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      console.error("Error during sign-out:", err);
      res.clearCookie("connect.sid");
      return res.status(500).json({ message: "Internal server error" });
    }
    res.status(200).json({ message: "Sign-out successful" });
  });
};
*/

export const forgotPassword = async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ message: "Email is required" });

  try {
    const user = await prisma.users.findUnique({ where: { email } });
    if (!user) return res.status(404).json({ message: "User not found" });

    // Tạo JWT reset token
    const token = jwt.sign({ id: user.id }, JWT_SECRET, { expiresIn: "15m" });

    // Insert vào bảng password_resets
    await prisma.password_resets.create({
      data: {
        user_id: user.id,
        token: token,
        expiresAt: new Date(Date.now() + 15 * 60 * 1000), // 15 phút
      },
    });

    // Gọi utils/email.js để gửi mail
    await sendResetPasswordEmail({
      to: email,
      userName: user.full_name || user.username,
      token,
    });

    res.json({ message: "Reset password link sent to email" });
  } catch (err) {
    console.error("Error in forgotPassword:", err);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const resetPassword = async (req, res) => {
  const { token, newPassword } = req.body;
  if (!token || !newPassword) {
    return res
      .status(400)
      .json({ message: "Token and new password are required" });
  }

  try {
    // Verify token bằng JWT
    const decoded = jwt.verify(token, JWT_SECRET);

    // Kiểm tra trong DB
    const resetEntry = await prisma.password_resets.findUnique({
      where: { token },
    });

    if (!resetEntry) {
      return res.status(400).json({ message: "Invalid token" });
    }

    if (resetEntry.expiresAt < new Date()) {
      return res.status(400).json({ message: "Token expired" });
    }

    // Hash mật khẩu mới
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // Update user
    await prisma.users.update({
      where: { id: decoded.id },
      data: {
        password_hash: hashedPassword,
        password_expires_at: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
      },
    });

    // Xoá token đã dùng
    await prisma.password_resets.delete({
      where: { token },
    });

    res.json({ message: "Password reset successful" });
  } catch (err) {
    console.error("Error in resetPassword:", err);
    res.status(400).json({ message: "Invalid or expired token" });
  }
};

//admin rights
export const createUserByAdmin = async (req, res) => {
  const { username, password, email, role } = req.body;

  if (!req.user || !(req.user.permissions & BigInt(16))) {
    // ví dụ quyền MANAGE_USERS
    return res.status(403).json({ message: "Forbidden" });
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  const roleRecord = await prisma.roles.findUnique({
    where: { name: role },
  });

  if (!roleRecord) {
    return res.status(400).json({ message: "Invalid role" });
  }

  const newUser = await prisma.users.create({
    data: {
      username,
      password_hash: hashedPassword,
      email,
      role_id: roleRecord.id,
    },
  });

  res.json({ message: "User created by admin", userId: newUser.id });
};
