import { Router } from "express";
import { getDashboardStats, getProfitReport } from "../controllers/report.controller.js";
const reportRouter = Router();


reportRouter.get("/profit", getProfitReport);
reportRouter.get("/dashboard/stats", getDashboardStats);

export default reportRouter;