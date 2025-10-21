import prisma from "../database/db_conn.js";
import fs from "fs";
import ExcelJS from "exceljs";

export const createPurchaseOrder = async (req, res) => {
  try {
    const { supplier, note, items } = req.body;

    if (!items || items.length === 0) {
      return res.status(400).json({ message: "Danh sách hàng nhập trống" });
    }

    // Tạo phiếu nhập
    const purchase = await prisma.purchase_orders.create({
      data: {
        supplier,
        note,
        total_amount: 0,
      },
    });

    let totalAmount = 0;

    // Ghi chi tiết nhập hàng + cập nhật kho
    for (const item of items) {
      const total_cost = item.quantity * item.unit_cost;
      totalAmount += total_cost;

      await prisma.purchase_order_items.create({
        data: {
          purchase_id: purchase.purchase_id,
          product_id: item.product_id,
          size_id: item.size_id,
          quantity: item.quantity,
          unit_cost: item.unit_cost,
          total_cost,
        },
      });

      // Tăng số lượng nếu hong có thì thêm vào luôn
      await prisma.product_sizes.upsert({
        where: {
          product_id_size_id: {
            product_id: item.product_id,
            size_id: item.size_id,
          },
        },
        update: {
          stock_quantity: { increment: item.quantity },
        },
        create: {
          product_id: item.product_id,
          size_id: item.size_id,
          stock_quantity: item.quantity,
        },
      });
    }

    // Cập nhật tổng tiền nhập
    const updatedPurchase = await prisma.purchase_orders.update({
      where: { purchase_id: purchase.purchase_id }, 
      data: { total_amount: totalAmount },
      include: { items: true }, 
    });

    return res.status(201).json({
      message: "Tạo phiếu nhập thành công",
      purchase: updatedPurchase,
    });
  } catch (error) {
    console.error("Error creating purchase order:", error);
    res.status(500).json({ message: "Lỗi server khi tạo phiếu nhập" });
  }
};
  
export const importPurchaseFromExcel = async (req, res) => {
  if (!req.file) return res.status(400).json({ message: "No file uploaded" });

  const filePath = req.file.path;
  const { supplier = null, note = null } = req.body;

  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.readFile(filePath);
    const worksheet = workbook.worksheets[0];

    // Expect header row: product_id | size_id | quantity | unit_cost
    const items = [];
    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return; // skip header
      const product_id = row.getCell(1).value;
      const size_id = row.getCell(2).value;
      const quantity = row.getCell(3).value;
      const unit_cost = row.getCell(4).value;

      // basic validation: skip empty rows
      if (!product_id && !size_id && !quantity && !unit_cost) return;

      items.push({
        product_id: Number(product_id),
        size_id: Number(size_id),
        quantity: Number(quantity),
        unit_cost: Number(unit_cost),
      });
    });

    if (items.length === 0) {
      // remove uploaded file
      fs.unlink(filePath, () => {});
      return res.status(400).json({ message: "Excel không có dữ liệu hàng" });
    }

    // Use transaction to create purchase and items, update stocks
    const result = await prisma.$transaction(async (tx) => {
      const purchase = await tx.purchase_orders.create({
        data: { supplier, note, total_amount: 0 },
      });

      let totalAmount = 0;

      for (const item of items) {
        const total_cost = item.quantity * item.unit_cost;
        totalAmount += total_cost;

        await tx.purchase_order_items.create({
          data: {
            purchase_id: purchase.purchase_id,
            product_id: item.product_id,
            size_id: item.size_id,
            quantity: item.quantity,
            unit_cost: item.unit_cost,
            total_cost,
          },
        });

        await tx.product_sizes.upsert({
          where: {
            product_id_size_id: {
              product_id: item.product_id,
              size_id: item.size_id,
            },
          },
          update: {
            stock_quantity: { increment: item.quantity },
          },
          create: {
            product_id: item.product_id,
            size_id: item.size_id,
            stock_quantity: item.quantity,
          },
        });
      }

      const updatedPurchase = await tx.purchase_orders.update({
        where: { purchase_id: purchase.purchase_id },
        data: { total_amount: totalAmount },
        include: { items: true },
      });

      return updatedPurchase;
    });

    // cleanup file
    fs.unlink(filePath, () => {});

    return res.status(201).json({ message: "Nhập hàng từ Excel thành công", purchase: result });
  } catch (error) {
    console.error("Error importing purchase from excel:", error);
    // cleanup file
    try {
      fs.unlinkSync(filePath);
    } catch (e) {
      // ignore
    }
    return res.status(500).json({ message: "Lỗi server khi nhập từ Excel" });
  }
};
