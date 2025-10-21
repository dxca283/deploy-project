import { Router } from "express";
import {
  getUserById,
  getUsers,
  checkUsername,
  addUser,
  deleteUser,
  updateUser,
  getUserIdByPhone,
  changePassword,
  getMe,
  updateMe,
  getCustomers,
  getStaffCount,
  updateCustomer,
  getFavoriteProduct,
  addFavoriteProduct,
  removeFavoriteProduct,
  toggleUserStatus,
} from "../controllers/user.controller.js";
import { authorize } from "../middlewares/auth.middleware.js";
import { authorizeRights } from "../middlewares/authRoles.middleware.js";
import { checkNewPasswordPolicy } from "../middlewares/validateAuth.js";
import {
  validateUpdateUser,
  validateSignUp,
} from "../middlewares/validateAuth.js";

const userRouter = Router();

/**
 * Profile (người dùng tự thao tác)
 */
userRouter.get("/me", authorize, getMe);
userRouter.put("/me", authorize, validateUpdateUser, updateMe);
userRouter.post(
  "/change-password",
  authorize,
  checkNewPasswordPolicy,
  changePassword
);

/* -------------------- 📏 Favorite -------------------- */
userRouter.get("/favorites", authorize, getFavoriteProduct);
userRouter.post("/favorites", authorize, addFavoriteProduct);
userRouter.delete("/favorites/:productId", authorize, removeFavoriteProduct);

/**
 * Quản trị (admin)
 */
// Lấy danh sách user
userRouter.get("/", authorize, authorizeRights(["manage_users"]), getUsers);

userRouter.get("/check-username/:username", checkUsername);

// Thêm user
userRouter.post(
  "/add",
  authorize,
  authorizeRights(["manage_users"]),
  validateSignUp,
  addUser
);
// Update trạng thái users
userRouter.put(
  "/:user_id/toggle-status",
  authorize,
  authorizeRights(["manage_users"]),
  toggleUserStatus
);

// Lấy user theo số điện thoại
userRouter.get(
  "/phone/:phone",
  authorize,
  authorizeRights(["manage_users"]),
  getUserIdByPhone
);

// Xóa user
userRouter.delete(
  "/delete/:user_id",
  authorize,
  authorizeRights(["manage_users"]),
  deleteUser
);
// Cập nhật user
userRouter.put(
  "/update/:id",
  authorize,
  authorizeRights(["manage_users"]),
  validateUpdateUser,
  updateUser
);

// Customer: danh sách khách hàng
userRouter.get(
  "/customers",
  authorize,
  authorizeRights(["view_customer"]),
  getCustomers
);

// Customer: update thông tin khách hàng
userRouter.put(
  "/customers/:id",
  authorize,
  authorizeRights(["edit_customer"]),
  validateUpdateUser,
  updateCustomer
);

// Thống kê số lượng staff
userRouter.get(
  "/staff-count",
  authorize,
  authorizeRights(["view_staff"]),
  getStaffCount
);
// Lấy user theo ID
userRouter.get("/:id", authorize, authorizeRights(["view_user"]), getUserById);
export default userRouter;
