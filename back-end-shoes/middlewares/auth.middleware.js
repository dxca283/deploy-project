import jwt from "jsonwebtoken";
import { JWT_SECRET } from "../config/env.js";
import prisma from "../database/db_conn.js";

export const authorize = async (req, res, next) => {
  try {
    let token;

    if (
      req.headers.authorization &&
      req.headers.authorization.startsWith("Bearer")
    ) {
      token = req.headers.authorization.split(" ")[1];
    }

    if (!token) {
      return res.status(401).json({ message: "No token" });
    }

    const decoded = jwt.verify(token, JWT_SECRET);
   
    const userId = decoded.id;

    const user = await prisma.users.findUnique({
      where: { id: userId },
      select: {
        id: true,
        username: true,
        full_name: true,
        email: true,
        phone: true,
        address: true,
        permissions: true,
        role_id: true,
        roles: {
          select: {
            id: true,
            name: true,
            rights: true,
          },
        },
      },
    });
    if (!user) {
      return res.status(401).json({ message: "Unauthorized: User not found" });
    }

    req.user = {
      ...user,
      permissions: (
        BigInt(user.permissions || 0) | BigInt(user.roles?.rights || 0)
      ).toString(),
    };
    console.log("Authorize OK:", req.user);

    next();
  } catch (error) {
    console.error("Authorize error:", error);
    res.status(401).json({ message: "Unauthorized", error: error.message });
  }
};

export const isAuthenticated = (req, res, next) => {
  if (req.session.user) {
    return next();
  }
  return res.status(401).json({ message: "Bạn chưa đăng nhập" });
};
