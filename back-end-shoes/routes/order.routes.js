import { Router } from "express";
import { authorize } from "../middlewares/auth.middleware.js";
import { authorizeRights } from "../middlewares/authRoles.middleware.js";
import {
  createOrder,
  getOrderById,
  getOrders,
  createOrderInventory,
  getAllPaidOrdersWithItems,
  cancelOrder,
  getAllOrderTotalAmount,
  getDailyRevenue,
  getTodayOrderTotalAmount,
} from "../controllers/order.controller.js";

const orderRouter = Router();

// 📦 Inventory (chỉ staff, admin)
orderRouter.post(
  "/inventory/:id",
  authorize,
  authorizeRights(["view_order"]),
  createOrderInventory
);
orderRouter.get(
  "/inventory/paid",
  authorize,
  authorizeRights(["view_order"]),
  getAllPaidOrdersWithItems
);
orderRouter.get(
  "/inventory/today/total",
  authorize,
  authorizeRights(["view_order"]),
  getTodayOrderTotalAmount
);
orderRouter.get(
  "/inventory/all/total",
  authorize,
  authorizeRights(["view_order"]),
  getAllOrderTotalAmount
);
orderRouter.get(
  "/inventory/dailyRevenue",
  authorize,
  authorizeRights(["view_order"]),
  getDailyRevenue
);

orderRouter.post("/checkout", authorize, createOrder);
orderRouter.post("/cancel/:order_id", authorize, cancelOrder);
orderRouter.get("/", authorize, getOrders);
orderRouter.get("/:id", authorize, getOrderById);

export default orderRouter;
