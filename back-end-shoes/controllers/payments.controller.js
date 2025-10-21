import prisma from "../database/db_conn.js";
import {
  paypalCreateOrder,
  paypalCaptureOrder,
} from "../services/paypal.service.js";
import { PAYMENT_CURRENCY } from "../config/env.js";
import { sendOrderSuccessEmail } from "../utils/send-email.js";

// --- Single order ---
export const createPaypalOrder = async (req, res) => {
  try {
    const { dbOrderId, shippingFee = 0, shippingAddress } = req.body;
    const currency = PAYMENT_CURRENCY;

    const order = await prisma.orders.findUnique({
      where: { id: Number(dbOrderId) },
      select: {
        id: true,
        total_amount: true,
        status: true,
        users: {
          select: {
            full_name: true,
            email: true,
            phone: true,
            address: true,
          },
        },
      },
    });

    if (!order)
      return res.status(404).json({ message: "Không tìm thấy order" });
    if (order.status !== "pending")
      return res
        .status(400)
        .json({ message: "Order không ở trạng thái pending" });

    const total = Number(order.total_amount);
    const shipping = Number(shippingFee) || 0;
    const totalWithShipping = total + shipping;

    // Map shippingAddress từ frontend, fallback nếu thiếu
    const ppShipping = {
      name: order.users.full_name || "N/A",
      address_line_1: shippingAddress?.address_line_1 || "N/A",
      address_line_2: shippingAddress?.address_line_2 || "",
      admin_area_2: shippingAddress?.admin_area_2 || "Hanoi",
      admin_area_1: shippingAddress?.admin_area_1 || "HN",
      postal_code: shippingAddress?.postal_code || "100000",
      country_code: shippingAddress?.country_code || "VN",
    };

    const ppOrder = await paypalCreateOrder({
      amount: totalWithShipping.toFixed(2),
      currency,
      dbOrderId,
      shippingAddress: ppShipping,
    });

    const approveLink = ppOrder.links.find((l) => l.rel === "approve")?.href;

    await prisma.orders.update({
      where: { id: dbOrderId },
      data: {
        payment_provider: "paypal",
        payment_ref: ppOrder.id,
        total_amount: totalWithShipping,
      },
    });

    return res.json({
      message: "Tạo PayPal order thành công",
      paypal_order_id: ppOrder.id,
      status: ppOrder.status,
      approve_url: approveLink,
    });
  } catch (error) {
    console.error(error);
    return res
      .status(500)
      .json({ message: "Lỗi tạo PayPal order", error: error.message });
  }
};

export const capturePaypalOrder = async (req, res) => {
  try {
    const { paypalOrderId, dbOrderId } = req.body;

    const order = await prisma.orders.findUnique({
      where: { id: Number(dbOrderId) },
      include: {
        users: true,
        order_items: {
          include: {
            products: true,
            sizes: true,
          },
        },
      },
    });

    if (!order)
      return res.status(404).json({ message: "Không tìm thấy order" });

    if (order.status === "paid")
      return res.json({ message: "Order đã thanh toán rồi", order });

    if (order.status !== "pending")
      return res
        .status(400)
        .json({ message: "Order không còn ở trạng thái pending" });

    // --- 1️⃣ Capture PayPal order ---
    const capture = await paypalCaptureOrder(paypalOrderId);

    // --- 2️⃣ Check capture thành công ---
    const paid =
      capture?.status === "COMPLETED" ||
      capture?.purchase_units?.some((u) =>
        u?.payments?.captures?.some((c) => c.status === "COMPLETED")
      );

    if (!paid)
      return res
        .status(400)
        .json({ message: "Capture không thành công", capture });

    // --- 3️⃣ Lấy tổng tiền + phí shipping từ PayPal ---
    const totalAmount = Number(order.total_amount); // lấy từ DB đã cộng ship

    // --- 4️⃣ Cập nhật DB trong transaction ---
    await prisma.$transaction(async (tx) => {
      await tx.orders.update({
        where: { id: Number(dbOrderId) },
        data: {
          status: "paid",
          total_amount: totalAmount,
          payment_info: JSON.stringify(capture),
        },
      });

      const items = order.order_items;
      for (const item of items) {
        await tx.product_sizes.update({
          where: {
            product_id_size_id: {
              product_id: item.product_id,
              size_id: item.size_id,
            },
          },
          data: {
            stock_quantity: { decrement: item.quantity },
            reserved_quantity: { decrement: item.quantity },
          },
        });
      }
    });

    // --- 5️⃣ Gửi email xác nhận đơn hàng ---
    try {
      await sendOrderSuccessEmail({
        to: order.users.email,
        userName: order.users.full_name || order.users.username,
        order, // order đã include items và users
      });
    } catch (mailErr) {
      console.error("Lỗi gửi email xác nhận đơn hàng:", mailErr);
      // Không throw lỗi, tránh ảnh hưởng API capture
    }

    return res.json({ message: "Thanh toán thành công", capture });
  } catch (err) {
    console.error(err);
    return res
      .status(500)
      .json({ message: "Lỗi capture PayPal", error: err.message });
  }
};

/*

// --- Multi-order session ---
export const createPaypalSession = async (req, res) => {
  try {
    const { orderIds, userId } = req.body;
    if (!userId) return res.status(400).json({ message: "Thiếu userId" });
    if (!Array.isArray(orderIds) || orderIds.length === 0)
      return res
        .status(400)
        .json({ message: "Không có đơn hàng nào được chọn" });

    const orders = await prisma.orders.findMany({
      where: { id: { in: orderIds }, user_id: userId, status: "pending" },
      select: { id: true, total_amount: true },
    });
    if (orders.length === 0)
      return res.status(400).json({ message: "Không có đơn hàng hợp lệ" });

    const totalAmount = orders.reduce(
      (sum, o) => sum + Number(o.total_amount),
      0
    );

    // 1. Tạo session trong DB trước
    const session = await prisma.payment_sessions.create({
      data: {
        user_id: userId,
        order_ids: orderIds,
        total_amount: totalAmount,
        status: "pending",
        paypal_ref: "",
      },
    });

    // 2. Tạo PayPal order thực cho session
    const ppOrder = await paypalCreateSessionOrder({
      totalAmount: totalAmount.toFixed(2),
      sessionId: session.id,
    });

    // 3. Cập nhật paypal_ref trong DB
    await prisma.payment_sessions.update({
      where: { id: session.id },
      data: { paypal_ref: ppOrder.id },
    });

    // 4. Chỉnh approve URL – đảm bảo paypal_order_id luôn có
    const approveLink = ppOrder.links.find((l) => l.rel === "approve")?.href;
    const approveUrlWithId = approveLink
      ? `${approveLink}&paypal_order_id=${ppOrder.id}`
      : null;

    return res.json({
      message: "Tạo session PayPal thành công",
      session_id: session.id,
      paypal_order_id: ppOrder.id,
      approve_url: approveUrlWithId,
    });
  } catch (error) {
    console.error(error);
    return res
      .status(500)
      .json({ message: "Lỗi tạo PayPal session", error: error.message });
  }
};

export const capturePaypalSession = async (req, res) => {
  try {
    const { sessionId, paypalOrderId } = req.body;

    const session = await prisma.payment_sessions.findUnique({
      where: { id: Number(sessionId) },
    });
    if (!session)
      return res.status(404).json({ message: "Không tìm thấy session" });
    if (session.status === "paid")
      return res.json({ message: "Session đã thanh toán" });

    // Capture  PayPal multi order
    const capture = await paypalCaptureSessionOrder(paypalOrderId);

    const paid =
      capture?.status === "COMPLETED" ||
      capture?.purchase_units?.some((u) =>
        u?.payments?.captures?.some((c) => c.status === "COMPLETED")
      );

    if (!paid)
      return res
        .status(400)
        .json({ message: "Capture không thành công", capture });

    // Transaction update session + orders + stock
    await prisma.$transaction(async (tx) => {
      await tx.payment_sessions.update({
        where: { id: session.id },
        data: {
          status: "paid",
          paypal_ref: paypalOrderId,
          updated_at: new Date(),
        },
      });

      const orderIds = session.order_ids;
      await tx.orders.updateMany({
        where: { id: { in: orderIds } },
        data: { status: "paid", payment_info: JSON.stringify(capture) },
      });

      const items = await tx.order_items.findMany({
        where: { order_id: { in: orderIds } },
      });
      for (const item of items) {
        await tx.product_sizes.update({
          where: {
            product_id_size_id: {
              product_id: item.product_id,
              size_id: item.size_id,
            },
          },
          data: {
            stock_quantity: { decrement: item.quantity },
            reserved_quantity: { decrement: item.quantity },
          },
        });
      }
    });

    return res.json({ message: "Thanh toán nhiều đơn thành công", capture });
  } catch (err) {
    console.error(err);
    return res
      .status(500)
      .json({ message: "Lỗi capture PayPal session", error: err.message });
  }
};

*/
