import { Router } from "express";
import { authorize } from "../middlewares/auth.middleware.js";
import {
  getCart,
  addToCart,
  addToCartInventory,
  updateCartItem,
  removeCartItem,
  clearCart,
  getCartInventory,
  removeCartItemInventory,
  updateCartItemInventory,
  getCartTotalPrice,
} from "../controllers/cart.controller.js";

const cartRouter = Router();

// 🛒 Customer Cart (yêu cầu login)
cartRouter.get("/", authorize, getCart);
cartRouter.post("/", authorize, addToCart);
cartRouter.put("/:itemId", authorize, updateCartItem);
cartRouter.delete("/:itemId", authorize, removeCartItem);
cartRouter.delete("/", authorize, clearCart);

// 🏬 Inventory Cart (staff dùng trong hệ thống quản lý)
cartRouter.post("/inventory", authorize, addToCartInventory);
cartRouter.get("/inventory/:id", authorize, getCartInventory);
cartRouter.put("/inventory/:id", authorize, updateCartItemInventory);
cartRouter.delete("/inventory/:id", authorize, removeCartItemInventory);

// 💰 Tính tổng giá trị giỏ (public, không cần login nếu chỉ cần đọc)
cartRouter.get("/total-price/:id", getCartTotalPrice);

export default cartRouter;
