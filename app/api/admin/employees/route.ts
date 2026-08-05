import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/guard";
import { hashPassword } from "@/lib/auth";

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const employees = await prisma.employee.findMany({
    orderBy: { createdAt: "desc" },
    select: { id: true, name: true, phone: true, isActive: true, createdAt: true },
  });
  return NextResponse.json({ employees });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { name, phone, password } = await req.json();
  if (!name || !phone || !password) {
    return NextResponse.json({ error: "入力内容が不正です" }, { status: 400 });
  }

  const existing = await prisma.employee.findUnique({ where: { phone } });
  if (existing) {
    return NextResponse.json({ error: "この電話番号は既に登録されています" }, { status: 409 });
  }

  const passwordHash = await hashPassword(password);
  const employee = await prisma.employee.create({
    data: { name, phone, passwordHash },
  });

  return NextResponse.json({ ok: true, employee: { id: employee.id, name: employee.name } });
}
