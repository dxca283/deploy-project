import { Router } from "express";
import {
  capturePaypalOrder,
  createPaypalOrder,
//   createPaypalSession,
//   capturePaypalSession,
} from "../../controllers/payments.controller.js";

const paymentsRouter = Router();

//Paypal
paymentsRouter.post("/paypal/create", createPaypalOrder);
paymentsRouter.post("/paypal/capture", capturePaypalOrder);

// routes/payment.routes.js
// paymentsRouter.post('/paypal/session/create', createPaypalSession);
// paymentsRouter.post('/paypal/session/capture', capturePaypalSession);

export default paymentsRouter;
