import prisma from "../database/db_conn.js";
import nodeCron from "node-cron";

async function cancelExpiredOrders() {
  const now = new Date();

  try {
    const expiredOrders = await prisma.orders.findMany({
      where: {
        status: "pending",
        expires_at: { lt: now },
      },
      include: {
        order_items: true, 
      },
    });

    for (const order of expiredOrders) {
      // Trừ reserved_quantity cho từng item
      for (const item of order.order_items) {
        if (!item.size_id) continue;

        const updated = await prisma.product_sizes.updateMany({
          where: {
            product_id: item.product_id,
            size_id: item.size_id,
          },
          data: { reserved_quantity: { decrement: item.quantity } },
        });

        console.log(
          `Trừ ${item.quantity} khỏi reserved_quantity cho product_id=${item.product_id} size_id=${item.size_id}, rows affected: ${updated.count}`
        );

        // Xóa order_item sau khi trừ
        await prisma.order_items.delete({
          where: { id: item.id },
        });
        console.log(`Xóa order_item id=${item.id}`);
      }

      // Cập nhật trạng thái đơn
      await prisma.orders.update({
        where: { id: order.id },
        data: { status: "cancelled" },
      });

      console.log(`Đơn hàng ${order.id} đã bị hủy do quá hạn.`);
    }

    if (expiredOrders.length === 0) {
      console.log("Không có đơn hàng nào quá hạn.");
    }
  } catch (err) {
    console.error("Error canceling expired orders:", err);
  }
}

// Cron job: chạy mỗi phút
function startCancelExpiredOrdersCron() {
  nodeCron.schedule("* * * * *", () => {
    cancelExpiredOrders();
  });
}

export default startCancelExpiredOrdersCron;
