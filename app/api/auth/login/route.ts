import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createSessionToken, setSessionCookie, verifyPassword } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const { phone, password } = await req.json();
  if (!phone || !password) {
    return NextResponse.json({ error: "電話番号とパスワードを入力してください" }, { status: 400 });
  }

  const employee = await prisma.employee.findUnique({ where: { phone } });
  if (!employee || !employee.isActive) {
    return NextResponse.json({ error: "電話番号またはパスワードが正しくありません" }, { status: 401 });
  }

  const valid = await verifyPassword(password, employee.passwordHash);
  if (!valid) {
    return NextResponse.json({ error: "電話番号またはパスワードが正しくありません" }, { status: 401 });
  }

  const token = await createSessionToken({
    sub: employee.id,
    role: "employee",
    name: employee.name,
  });
  await setSessionCookie(token);

  return NextResponse.json({ ok: true, name: employee.name });
}
