import { Router } from "express";
import { createPurchaseOrder, importPurchaseFromExcel } from "../controllers/purchase.controller.js";
import upload from "../middlewares/upload.js";

const purchaseRouter = Router();


purchaseRouter.post("/create", createPurchaseOrder);
// import from excel - multipart/form-data with field 'file'
purchaseRouter.post("/import", upload.single("file"), importPurchaseFromExcel);

export default purchaseRouter;