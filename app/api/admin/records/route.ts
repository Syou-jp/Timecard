import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/guard";
import { isPunchType } from "@/lib/punch-types";

export async function GET(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const startParam = searchParams.get("start");
  const endParam = searchParams.get("end");
  const employeeId = searchParams.get("employeeId");
  const storeId = searchParams.get("storeId");

  const where: {
    employeeId?: string;
    storeId?: string;
    timestamp?: { gte?: Date; lte?: Date };
  } = {};
  if (employeeId) where.employeeId = employeeId;
  if (storeId) where.storeId = storeId;
  if (startParam || endParam) {
    where.timestamp = {};
    if (startParam) where.timestamp.gte = new Date(`${startParam}T00:00:00+09:00`);
    if (endParam) where.timestamp.lte = new Date(`${endParam}T23:59:59.999+09:00`);
  }

  const records = await prisma.punchRecord.findMany({
    where,
    orderBy: { timestamp: "desc" },
    include: { store: true, employee: true },
    take: 500,
  });

  return NextResponse.json({ records });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const body = await req.json();
  const { employeeId, type, timestamp, storeId } = body as {
    employeeId: string;
    type: string;
    timestamp: string;
    storeId?: string | null;
  };

  if (!employeeId || !isPunchType(type) || !timestamp) {
    return NextResponse.json({ error: "入力内容が不正です" }, { status: 400 });
  }

  const record = await prisma.punchRecord.create({
    data: {
      employeeId,
      type,
      timestamp: new Date(timestamp),
      storeId: storeId ?? null,
      latitude: null,
      longitude: null,
    },
  });

  await prisma.punchEditAudit.create({
    data: {
      punchRecordId: record.id,
      editedBy: auth.session.sub,
      fieldName: "*",
      oldValue: null,
      newValue: JSON.stringify({ employeeId, type, timestamp, storeId }),
      changeType: "create",
    },
  });

  return NextResponse.json({ ok: true, record });
}
