import prisma from "../database/db_conn.js";
import dayjs from "dayjs";

export const getProfitReport = async (req, res) => {
  try {
    const summary = await prisma.order_items.aggregate({
      _sum: {
        price: true,
        cost: true,
        profit: true,
      },
    });

    res.json({
      total_revenue: summary._sum.price || 0,
      total_cost: summary._sum.cost || 0,
      total_profit: summary._sum.profit || 0,
    });
  } catch (error) {
    console.error("Error generating report:", error);
    res.status(500).json({ message: "Lỗi khi thống kê lợi nhuận" });
  }
};

export const getDashboardStats = async (req, res) => {
  try {
    // 🕒 Lấy startDate và endDate từ query
    const { startDate, endDate } = req.query;

    // Nếu không có filter -> mặc định 30 ngày gần nhất
    const start = startDate
      ? new Date(startDate)
      : dayjs().subtract(30, "day").toDate();
    const end = endDate ? new Date(endDate) : new Date();

    const now = dayjs();
    const todayStart = now.startOf("day").toDate();
    const monthStart = now.startOf("month").toDate();

    // 🔹 1. Doanh thu hôm nay
    const revenueTodayData = await prisma.orders.aggregate({
      _sum: { total_amount: true },
      where: {
        status: { in: ["paid", "delivered"] },
        created_at: { gte: todayStart },
      },
    });
    const revenueToday = revenueTodayData._sum.total_amount || 0;

    // 🔹 2. Doanh thu tháng
    const revenueMonthData = await prisma.orders.aggregate({
      _sum: { total_amount: true },
      where: {
        status: { in: ["paid", "delivered"] },
        created_at: { gte: monthStart },
      },
    });
    const revenueMonth = revenueMonthData._sum.total_amount || 0;

    // 🔹 3. Thống kê số lượng đơn hàng
    const [paidTodayCount, totalPaidOrders] = await Promise.all([
      prisma.orders.count({
        where: {
          status: { in: ["paid", "delivered"] },
          created_at: { gte: todayStart },
        },
      }),
      prisma.orders.count({
        where: { status: { in: ["paid", "delivered"] } },
      }),
    ]);

    // 🔹 4. Đếm số lượng theo trạng thái (toàn bộ)
    const statusCounts = await prisma.orders.groupBy({
      by: ["status"],
      _count: { status: true },
    });
    const statsMap = Object.fromEntries(
      statusCounts.map((s) => [s.status, s._count.status])
    );

    // 🔹 5. Top sản phẩm bán chạy (top 10) — FIX DOANH THU
    const orderItems = await prisma.order_items.findMany({
      select: {
        product_id: true,
        price: true,
        quantity: true,
      },
    });

    const productStats = {};
    for (const item of orderItems) {
      const id = item.product_id;
      if (!productStats[id]) {
        productStats[id] = { sold: 0, revenue: 0 };
      }

      productStats[id].sold += item.quantity || 0;
      productStats[id].revenue += (item.price || 0) * (item.quantity || 0);
    }

    const topProductsRaw = Object.entries(productStats)
      .map(([productId, stats]) => ({
        product_id: Number(productId),
        ...stats,
      }))
      .sort((a, b) => b.sold - a.sold)
      .slice(0, 10);

    const topProductDetails = await Promise.all(
      topProductsRaw.map(async (item) => {
        const prod = await prisma.products.findUnique({
          where: { id: item.product_id },
          select: { name: true },
        });

        return {
          name: prod?.name || "Unknown",
          sold: item.sold,
          revenue: item.revenue,
        };
      })
    );

    // 🔹 6. Doanh thu theo ngày (lọc theo khoảng frontend)
    const ordersInRange = await prisma.orders.findMany({
      where: {
        status: { in: ["paid", "delivered"] },
        created_at: {
          gte: start,
          lte: end,
        },
      },
      select: {
        total_amount: true,
        created_at: true,
      },
    });

    // Gom nhóm doanh thu theo ngày (YYYY-MM-DD)
    const revenueByDate = {};
    ordersInRange.forEach((order) => {
      const dateKey = dayjs(order.created_at).format("YYYY-MM-DD");
      revenueByDate[dateKey] =
        (revenueByDate[dateKey] || 0) + Number(order.total_amount);
    });

    // Chuyển thành mảng để frontend hiển thị biểu đồ
    const revenueOverTime = Object.entries(revenueByDate).map(
      ([date, revenue]) => ({
        date,
        revenue,
      })
    );

    // 🔹 7. Trả kết quả về frontend
    res.json({
      stats: {
        revenueToday,
        revenueMonth,
        ordersToday: paidTodayCount,
        totalOrders: totalPaidOrders,
        cancelled: statsMap.cancelled || 0,
        returned: statsMap.returned || 0,
        completed: statsMap.paid || 0,
      },
      revenueOverTime,
      topProducts: topProductDetails,
      range: {
        start,
        end,
      },
    });
  } catch (error) {
    console.error("Error in getDashboardStats:", error);
    res.status(500).json({
      message: "Lỗi khi lấy thống kê",
      error: error.message,
    });
  }
};
