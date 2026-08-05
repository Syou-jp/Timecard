import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/guard";

export async function GET(req: NextRequest) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;
  if (auth.session.role !== "employee") {
    return NextResponse.json({ error: "権限がありません" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const startParam = searchParams.get("start");
  const endParam = searchParams.get("end");

  const where: { employeeId: string; timestamp?: { gte?: Date; lte?: Date } } = {
    employeeId: auth.session.sub,
  };
  if (startParam || endParam) {
    where.timestamp = {};
    if (startParam) where.timestamp.gte = new Date(`${startParam}T00:00:00+09:00`);
    if (endParam) where.timestamp.lte = new Date(`${endParam}T23:59:59.999+09:00`);
  }

  const records = await prisma.punchRecord.findMany({
    where,
    orderBy: { timestamp: "desc" },
    include: { store: true },
  });

  return NextResponse.json({ records });
}
