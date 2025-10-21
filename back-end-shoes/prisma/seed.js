import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// Danh sách quyền (chỉ cần tên, flag sẽ auto = 1 << index)
const rightsList = [
  "view_product",
  "create_product",
  "edit_product",
  "delete_product",
  "manage_users",
  "view_order",
  "update_order_status",
  "refund_order",
  "delete_order",
  "view_customer",
  "block_customer",
  "edit_customer",
  "view_staff",
  "manage_staff",
  "manage_role",
  "manage_permission",
  "view_report",
  "export_report",
  "view_log",
  "system_setting",
];

async function main() {
  // Insert quyền
  for (let i = 0; i < rightsList.length; i++) {
    const flag = 1n << BigInt(i); // dịch bit
    await prisma.rights.upsert({
      where: { name: rightsList[i] },
      update: { flag },
      create: {
        flag,
        name: rightsList[i],
        description: `Quyền ${rightsList[i]}`,
      },
    });
  }

  // Tính quyền cho Staff
  const staffRights = [
    "view_product",
    "create_product",
    "edit_product",
    "manage_users",
    "view_order",
    "update_order_status",
    "refund_order",
    "view_customer",
    "edit_customer",
    "view_staff",
  ];
  let staffFlag = 0n;
  for (let i = 0; i < rightsList.length; i++) {
    if (staffRights.includes(rightsList[i])) {
      staffFlag |= 1n << BigInt(i);
    }
  }

  // Tính quyền cho Admin = tất cả
  let adminFlag = (1n << BigInt(rightsList.length)) - 1n;

  // Insert roles
  await prisma.roles.upsert({
    where: { name: "Customer" },
    update: { rights: 0n },
    create: { name: "Customer", rights: 0n },
  });

  await prisma.roles.upsert({
    where: { name: "Staff" },
    update: { rights: staffFlag },
    create: { name: "Staff", rights: staffFlag },
  });

  await prisma.roles.upsert({
    where: { name: "Admin" },
    update: { rights: adminFlag },
    create: { name: "Admin", rights: adminFlag },
  });
}

main()
  .then(() => {
    console.log(" Seed completed!");
  })
  .catch((e) => {
    console.error(" Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
