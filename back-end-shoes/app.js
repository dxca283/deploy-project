import express from "express";
import { PORT } from "./config/env.js";
import userRouter from "./routes/user.routes.js";
import authRouter from "./routes/auth.routes.js";
import productRouter from "./routes/product.routes.js";
import categoryRouter from "./routes/category.routes.js";
import orderRouter from "./routes/order.routes.js";
import arcjetMiddleware from "./middlewares/arcjet.middleware.js";
import cartRouter from "./routes/cart.routes.js";
import { connectDB } from "./database/db_conn.js";
import paymentsRouter from "./routes/payments/payments.routes.js";
import cors from "cors";
// import session from "express-session";
import cookieParser from "cookie-parser";
import startCancelExpiredOrdersCron from "./services/orderCleanup.js";
import purchaseRouter from "./routes/purchase.routes.js";
import reportRouter from "./routes/report.routes.js";



const app = express();

app.use(cors({
  origin: '*',
}));
app.use(express.json({ limit: '10mb' })); // tăng theo nhu cầu
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

app.use(arcjetMiddleware);
app.use(cookieParser());
// app.use(session({
//   secret: SESSION_SECRET, 
//   resave: false,
//   saveUninitialized: false,
//   cookie: { 
//     httpOnly: true, // ngăn JS trên browser đọc cookie
//     secure: false,  // true nếu dùng https
//     maxAge: 1000 * 60 * 60 // 1 giờ
//   }
// }));


app.set('trust proxy', true); 


app.use("/api/v1/users", userRouter);
app.use("/api/v1/auth", authRouter);
app.use("/api/v1/products", productRouter);
app.use("/api/v1/categories", categoryRouter);
app.use("/api/v1/orders", orderRouter);
app.use("/api/v1/cart", cartRouter);
app.use("/api/v1/payments", paymentsRouter);
app.use("/api/v1/purchase", purchaseRouter);
app.use("/api/v1/reports", reportRouter);

// Bắt đầu cron job
startCancelExpiredOrdersCron();

app.listen(PORT, async () => {
  console.log(`Server is running on port ${PORT}`);
  connectDB();
});
