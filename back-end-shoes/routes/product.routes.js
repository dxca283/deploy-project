import { Router } from "express";
import {
  addProdSizes,
  addProductImages,
  createProduct,
  importProducts,
  deleteProdSize,
  deleteProductImage,
  getProductById,
  getProducts,
  searchProducts,
  updateProdSize,
  getProductByCategory,
  getProductImagesByIdProduct,
  deleteAllProductImages,
  getAllProductSize,
  removeProductById,
  updateProduct,
  getSizeLabels,
  searchProductsNoPagination,
  getProductsInventory
} from "../controllers/product.controller.js";
import { authorize } from "../middlewares/auth.middleware.js";
import { authorizeRights } from "../middlewares/authRoles.middleware.js";
import upload from "../middlewares/upload.js";

const productRouter = Router();

/* -------------------- 🔎 SEARCH & CATEGORY -------------------- */
productRouter.get("/search", searchProducts);
productRouter.get("/search-navbar", searchProductsNoPagination);

productRouter.get("/category/:category_id", getProductByCategory);

/* -------------------- 🖼 PRODUCT IMAGES -------------------- */
productRouter.get(
  "/:productId/images",
  authorize,
  authorizeRights(["view_product"]),
  getProductImagesByIdProduct
);
productRouter.post(
  "/:productId/images",
  authorize,
  authorizeRights(["edit_product"]),
  upload.array("images", 5),
  addProductImages
);
productRouter.delete(
  "/:productId/images",
  authorize,
  authorizeRights(["delete_product"]),
  deleteAllProductImages
);
productRouter.delete(
  "/:productId/images/:imageId",
  authorize,
  authorizeRights(["delete_product"]),
  deleteProductImage
);

/* -------------------- 📏 PRODUCT SIZES -------------------- */
// lưu ý: route tĩnh /sizes/sizes-label phải đặt trước /sizes/:sizeId
productRouter.get(
  "/sizes/sizes-label",
  getSizeLabels
);
productRouter.get(
  "/sizes",
  authorize,
  authorizeRights(["view_staff"]),
  getAllProductSize
);
productRouter.post(
  "/:productId/sizes/:size_id",
  authorize,
  authorizeRights(["view_staff"]),
  addProdSizes
);
productRouter.put(
  "/:productId/sizes/:sizeId",
  authorize,
  authorizeRights(["view_staff"]),
  updateProdSize
);
productRouter.delete(
  "/sizes/:sizeId",
  authorize,
  authorizeRights(["view_staff"]),
  deleteProdSize
);

/* -------------------- 📦 PRODUCTS -------------------- */
productRouter.get("/", getProducts);
productRouter.get("/inventory", getProductsInventory);

// tạo sản phẩm
productRouter.post(
  "/inventory",
  authorize,
  authorizeRights(["manage_staff"]),
  createProduct
);

productRouter.post(
  "/import",
  authorize,
  authorizeRights(["manage_staff"]),
  upload.single("file"),
  importProducts
);

// cập nhật, xóa, xem chi tiết (param động đặt sau cùng)
productRouter.put(
  "/:id",
  authorize,
  authorizeRights(["manage_staff"]),
  updateProduct
);
productRouter.delete(
  "/:productId",
  authorize,
  authorizeRights(["manage_staff"]),
  removeProductById
);
productRouter.get(
  "/:productId",
  getProductById
);

export default productRouter;
