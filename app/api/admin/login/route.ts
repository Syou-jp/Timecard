import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createSessionToken, setSessionCookie, verifyPassword } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const { phone, password } = await req.json();
  if (!phone || !password) {
    return NextResponse.json({ error: "電話番号とパスワードを入力してください" }, { status: 400 });
  }

  const admin = await prisma.admin.findUnique({ where: { phone } });
  if (!admin) {
    return NextResponse.json({ error: "電話番号またはパスワードが正しくありません" }, { status: 401 });
  }

  const valid = await verifyPassword(password, admin.passwordHash);
  if (!valid) {
    return NextResponse.json({ error: "電話番号またはパスワードが正しくありません" }, { status: 401 });
  }

  const token = await createSessionToken({
    sub: admin.id,
    role: "admin",
    name: admin.name,
  });
  await setSessionCookie(token);

  return NextResponse.json({ ok: true, name: admin.name });
}
