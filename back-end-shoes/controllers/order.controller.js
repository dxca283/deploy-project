import prisma from "../database/db_conn.js";
import {
  decreaseProdSizeStock,
  actuallyDecreaseStock,
} from "./product.controller.js";

/* -------------------- 📏 CRUD orders -------------------- */

export const createOrder = async (req, res) => {
  const user_id = req.user.id;

  try {
    // Lấy giỏ hàng của user
    const cartItems = await prisma.cart.findMany({
      where: { user_id },
      include: {
        products: {
          include: {
            product_images: true,
          },
        },
        sizes: true,
      },
    });

    if (cartItems.length === 0) {
      return res.status(400).json({ message: "Giỏ hàng trống" });
    }

    // Tính tổng tiền
    const totalAmountNumber = cartItems.reduce(
      (sum, item) => sum + Number(item.products.price) * Number(item.quantity),
      0
    );
    const totalAmount = Number(totalAmountNumber.toFixed(2));

    // 3. Transaction để đảm bảo an toàn
    const orderResult = await prisma.$transaction(async (tx) => {
      // a. Tạo order
      const order = await tx.orders.create({
        data: {
          total_amount: totalAmount,
          status: "pending",
          expires_at: new Date(Date.now() + 15 * 60 * 1000),
          users: {
            connect: { id: user_id },
          },
        },
      });

      // b. Tạo order_items + trừ stock
      for (const item of cartItems) {
        const stockUpdate = await decreaseProdSizeStock(
          item.product_id,
          item.size_id,
          item.quantity
        );
        if (!stockUpdate.success) {
          throw new Error(stockUpdate.message);
        }
        // 🔹 Lấy giá vốn từ lần nhập gần nhất
        const lastPurchase = await tx.purchase_order_items.findFirst({
          where: {
            product_id: item.product_id,
            size_id: item.size_id,
          },
          orderBy: { created_at: "desc" },
        });

        const unit_cost = lastPurchase ? Number(lastPurchase.unit_cost) : 0;
        const cost = unit_cost * item.quantity;

        // 🔹 Tính lợi nhuận
        const price = Number(item.products.price);
        const profit = (price - unit_cost) * item.quantity;

        await tx.order_items.create({
          data: {
            order_id: order.id,
            product_id: item.product_id,
            size_id: item.size_id,
            quantity: item.quantity,
            price: item.products.price,
            cost: cost,
            profit: profit,
          },
        });
      }

      // c. Xoá giỏ hàng
      await tx.cart.deleteMany({
        where: { user_id },
      });

      return order;
    });

    res.status(201).json({
      message: "Tạo đơn hàng thành công",
      order: {
        ...orderResult,
        total_amount: totalAmount,
        status: "pending",
        items: cartItems.map((item) => ({
          id: item.id,
          product_id: item.product_id,
          size_id: item.size_id,
          quantity: item.quantity,
          price: item.products.price,
          products: item.products,
          size_label: item.sizes?.size_label || "N/A",
        })),
      },
    });
  } catch (error) {
    console.error("Error creating order:", error);
    res
      .status(500)
      .json({ message: "Lỗi khi tạo đơn hàng", error: error.message });
  }
};

export const cancelOrder = async (req, res) => {
  try {
    const { order_id } = req.params;
    const user_id = req.user.id;

    if (!order_id) {
      return res.status(400).json({ message: "Thiếu order id" });
    }

    // Lấy đơn hàng và items
    const order = await prisma.orders.findUnique({
      where: { id: Number(order_id) },
      include: { order_items: true },
    });

    if (!order) {
      return res.status(404).json({ message: "Đơn hàng không tồn tại" });
    }

    if (order.user_id !== user_id) {
      return res
        .status(403)
        .json({ message: "Không có quyền hủy đơn hàng này" });
    }

    if (order.status !== "pending") {
      return res
        .status(400)
        .json({ message: "Chỉ có thể hủy đơn hàng đang chờ" });
    }

    // Transaction: cập nhật reserved và đổi trạng thái order
    await prisma.$transaction(async (tx) => {
      for (const item of order.order_items) {
        await tx.product_sizes.updateMany({
          where: {
            product_id: item.product_id,
            size_id: item.size_id,
          },
          data: {
            reserved_quantity: { decrement: item.quantity },
          },
        });
      }
      // Xóa tất cả order_items của đơn
      await tx.order_items.deleteMany({
        where: { order_id: Number(order_id) },
      });
      await tx.orders.update({
        where: { id: Number(order_id) },
        data: { status: "cancelled" },
      });
    });

    res.json({ message: "Đã hủy đơn hàng thành công" });
  } catch (error) {
    console.error("Cancel order error:", error);
    res.status(500).json({
      message: "Lỗi khi hủy đơn hàng",
      error: error.message,
    });
  }
};

export const getOrderById = async (req, res) => {
  try {
    const { id } = req.params;
    const order = await prisma.orders.findFirst({
      where: {
        id: Number(id),
        user_id: req.user.id,
      },
      include: {
        users: {
          select: {
            full_name: true,
            address: true,
            phone: true,
            email: true,
          },
        },
        order_items: {
          include: {
            products: {
              select: {
                name: true,
                product_images: { select: { image_url: true } }, // Thêm nếu cần hiển thị ảnh
              },
            },
            sizes: { select: { size_label: true } },
          },
        },
      },
    });

    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    res.json(order);
  } catch (error) {
    res
      .status(500)
      .json({ message: "Error fetching order", error: error.message });
  }
};

export const getOrders = async (req, res) => {
  try {
    const { status } = req.query; // lấy status từ query nếu có

    const whereClause = {
      user_id: req.user.id,
      ...(status ? { status } : {}), // nếu có status thì thêm vào filter
    };

    const orders = await prisma.orders.findMany({
      where: whereClause,
      orderBy: { created_at: "desc" },
      include: {
        order_items: {
          include: {
            products: { select: { name: true } },
            sizes: { select: { size_label: true } },
          },
        },
      },
    });

    res.json(orders);
  } catch (error) {
    res.status(500).json({
      message: "Error fetching orders",
      error: error.message,
    });
  }
};
export const getOrderItems = async (req, res) => {
  try {
    const orderItems = await prisma.order_items.findMany({
      include: {
        products: {
          select: {
            id: true,
            name: true,
            price: true,
          },
        },
        sizes: true,
        orders: {
          select: {
            user_id: true,
          },
        },
      },
    });

    res.json({ orderItems });
  } catch (error) {
    res.status(500).json({
      message: "Error fetching order_items",
      error: error.message,
    });
  }
};

/* -------------------- 📏 INVENTORY ORDERS -------------------- */

export const createOrderInventory = async (req, res) => {
  const user_id = Number(req.params.id);

  try {
    // Lấy giỏ hàng của user
    const cartItems = await prisma.cart.findMany({
      where: { user_id },
      include: {
        products: true,
      },
    });

    if (cartItems.length === 0) {
      return res.status(400).json({ message: "Giỏ hàng trống" });
    }

    // Tính tổng tiền
    const totalAmount = cartItems.reduce(
      (sum, item) => sum + Number(item.products.price) * Number(item.quantity),
      0
    );

    // Transaction để đảm bảo an toàn
    const orderResult = await prisma.$transaction(async (tx) => {
      // Tạo order
      const order = await tx.orders.create({
        data: {
          total_amount: totalAmount,
          status: "paid",
          users: {
            connect: { id: user_id },
          },
        },
      });

      // 🔹 VÒNG LẶP TẠO order_items + trừ stock
      for (const item of cartItems) {
        const stockUpdate = await actuallyDecreaseStock(
          item.product_id,
          item.size_id,
          item.quantity
        );
        if (!stockUpdate.success) {
          throw new Error(stockUpdate.message);
        }

        // 🔹 LẤY COST TỪ LẦN NHẬP GẦN NHẤT (purchase_order_items)
        const lastPurchase = await tx.purchase_order_items.findFirst({
          where: {
            product_id: item.product_id,
            size_id: item.size_id,
          },
          orderBy: {
            created_at: "desc",
          },
        });

        // Nếu chưa có cost thì gán 0
        const unit_cost = lastPurchase ? Number(lastPurchase.unit_cost) : 0;
        const cost = unit_cost * item.quantity;

        // 🔹 TÍNH PROFIT
        const price = Number(item.products.price);
        const profit = (price - unit_cost) * item.quantity;

        // 🔹 TẠO order_item có cả cost & profit
        await tx.order_items.create({
          data: {
            order_id: order.id,
            product_id: item.product_id,
            size_id: item.size_id,
            quantity: item.quantity,
            price: price,
            cost: cost,
            profit: profit,
          },
        });
      }

      // Xoá giỏ hàng
      await tx.cart.deleteMany({
        where: { user_id },
      });

      return order;
    });

    res.status(201).json({
      message: "Tạo đơn hàng thành công",
      order: {
        ...orderResult,
        total_amount: totalAmount,
        status: "paid",
        items: cartItems,
      },
    });
  } catch (error) {
    console.error("Error creating order:", error);
    res.status(500).json({
      message: "Lỗi khi tạo đơn hàng",
      error: error.message,
    });
  }
};

// Lấy tất cả order có status 'paid', kèm thông tin sản phẩm, size, quantity
export const getAllPaidOrdersWithItems = async (req, res) => {
  try {
    const orders = await prisma.orders.findMany({
      where: { status: "paid" },
      select: {
        id: true,
        user_id: true,
        total_amount: true,
        status: true,
        created_at: true,
        users: {
          select: {
            full_name: true,
            email: true,
            phone: true,
            address: true,
          },
        },
        order_items: {
          select: {
            quantity: true,
            products: { select: { name: true } },
            sizes: { select: { size_label: true } },
          },
        },
      },
      orderBy: { created_at: "desc" },
    });

    // Định dạng lại dữ liệu trả về
    const formatted = orders.map((order) => ({
      id: order.id,
      user_id: order.user_id,
      total: order.total_amount,
      status: order.status,
      user: {
        full_name: order.users?.full_name || null,
        email: order.users?.email || null,
        phone: order.users?.phone || null,
        address: order.users?.address || null,
      },
      items: order.order_items.map((item) => ({
        product_name: item.products?.name || null,
        size_label: item.sizes?.size_label || null,
        quantity: item.quantity,
      })),
      created_at: order.created_at,
    }));

    res.json(formatted);
  } catch (error) {
    console.error("Error fetching paid orders:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const getDailyRevenue = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    const where = {
      status: "paid",
    };
    if (startDate || endDate) {
      where.created_at = {};
      if (startDate) where.created_at.gte = new Date(startDate);
      if (endDate) where.created_at.lte = new Date(endDate);
    }

    const orders = await prisma.orders.findMany({
      where,
      select: {
        created_at: true,
        total_amount: true,
      },
      orderBy: { created_at: "asc" },
    });

    // Tối ưu: Group by date với Map thay vì object
    const revenueByDate = new Map();

    for (const order of orders) {
      const date = order.created_at.toISOString().split("T")[0];
      const amount = Number(order.total_amount);

      if (revenueByDate.has(date)) {
        revenueByDate.set(date, revenueByDate.get(date) + amount);
      } else {
        revenueByDate.set(date, amount);
      }
    }

    // Format to array - sắp xếp theo ngày
    const formattedData = Array.from(revenueByDate.entries())
      .map(([date, total_revenue]) => ({
        date,
        total_revenue,
      }))
      .sort((a, b) => a.date.localeCompare(b.date));

    res.json(formattedData);
  } catch (error) {
    console.error("Error fetching daily revenue:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const getTodayOrderTotalAmount = async (req, res) => {
  try {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date();
    end.setHours(23, 59, 59, 999);

    const orders = await prisma.orders.findMany({
      where: {
        created_at: {
          gte: start,
          lte: end,
        },
        status: "paid",
      },
      select: { total_amount: true },
    });

    const total = orders.reduce((sum, o) => sum + Number(o.total_amount), 0);
    res.json({ total_amount: total });
  } catch (error) {
    console.error("Error calculating today's order total:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};
// tính tổng doanh thu
export const getAllOrderTotalAmount = async (req, res) => {
  try {
    const orders = await prisma.orders.findMany({
      where: {
        status: "paid",
      },
      select: { total_amount: true },
    });

    const total = orders.reduce((sum, o) => sum + Number(o.total_amount), 0);
    res.json({ total_amount: total });
  } catch (error) {
    console.error("Error calculating all orders total:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};
