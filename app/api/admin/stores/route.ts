import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/guard";
import { requireSession } from "@/lib/guard";

export async function GET() {
  // 打卡畫面(employee)也需要讀店面清單以外的用途不多，但目前只有 admin 使用；一般員工不需要看
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const stores = await prisma.store.findMany({ orderBy: { name: "asc" } });
  return NextResponse.json({ stores });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { name, latitude, longitude } = await req.json();
  if (!name || typeof latitude !== "number" || typeof longitude !== "number") {
    return NextResponse.json({ error: "入力内容が不正です" }, { status: 400 });
  }

  const store = await prisma.store.create({ data: { name, latitude, longitude } });
  return NextResponse.json({ ok: true, store });
}
