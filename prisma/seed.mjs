import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const adminPhone = "0900000000";
  const adminPassword = "admin1234";
  const existingAdmin = await prisma.admin.findUnique({ where: { phone: adminPhone } });
  if (!existingAdmin) {
    await prisma.admin.create({
      data: {
        phone: adminPhone,
        name: "管理者",
        passwordHash: await bcrypt.hash(adminPassword, 10),
      },
    });
    console.log(`管理者アカウント作成: ${adminPhone} / ${adminPassword}`);
  }

  // 草津溫泉區暫定座標，請至 /admin/stores 調整為實際地址
  const stores = [
    { name: "森", latitude: 36.6217, longitude: 138.5972 },
    { name: "櫻", latitude: 36.6260, longitude: 138.6010 },
  ];
  for (const s of stores) {
    const existing = await prisma.store.findUnique({ where: { name: s.name } });
    if (!existing) {
      await prisma.store.create({ data: s });
      console.log(`店舗作成: ${s.name}`);
    }
  }

  const testEmployees = [
    { phone: "0911111111", name: "テスト太郎", password: "test1234" },
    { phone: "0933333333", name: "佐藤次郎", password: "test1234" },
    { phone: "0944444444", name: "鈴木三郎", password: "test1234" },
    { phone: "0955555555", name: "高橋四郎", password: "test1234" },
  ];
  for (const e of testEmployees) {
    const existing = await prisma.employee.findUnique({ where: { phone: e.phone } });
    if (!existing) {
      await prisma.employee.create({
        data: {
          phone: e.phone,
          name: e.name,
          passwordHash: await bcrypt.hash(e.password, 10),
        },
      });
      console.log(`テスト従業員アカウント作成: ${e.phone} / ${e.password} (${e.name})`);
    }
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
