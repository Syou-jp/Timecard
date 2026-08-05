import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/guard";
import { isPunchType } from "@/lib/punch-types";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const { id } = await params;

  const existing = await prisma.punchRecord.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "見つかりません" }, { status: 404 });
  }

  const body = await req.json();
  const { type, timestamp, storeId } = body as {
    type?: string;
    timestamp?: string;
    storeId?: string | null;
  };

  const updates: { type?: string; timestamp?: Date; storeId?: string | null } = {};
  const auditEntries: { fieldName: string; oldValue: string | null; newValue: string | null }[] = [];

  if (type !== undefined && type !== existing.type) {
    if (!isPunchType(type)) {
      return NextResponse.json({ error: "不正な打刻種別です" }, { status: 400 });
    }
    updates.type = type;
    auditEntries.push({ fieldName: "type", oldValue: existing.type, newValue: type });
  }

  if (timestamp !== undefined) {
    const newTs = new Date(timestamp);
    if (newTs.getTime() !== existing.timestamp.getTime()) {
      updates.timestamp = newTs;
      auditEntries.push({
        fieldName: "timestamp",
        oldValue: existing.timestamp.toISOString(),
        newValue: newTs.toISOString(),
      });
    }
  }

  if (storeId !== undefined && storeId !== existing.storeId) {
    updates.storeId = storeId;
    auditEntries.push({
      fieldName: "storeId",
      oldValue: existing.storeId,
      newValue: storeId,
    });
  }

  if (auditEntries.length === 0) {
    return NextResponse.json({ ok: true, record: existing });
  }

  const record = await prisma.punchRecord.update({ where: { id }, data: updates });

  await prisma.punchEditAudit.createMany({
    data: auditEntries.map((e) => ({
      punchRecordId: id,
      editedBy: auth.session.sub,
      fieldName: e.fieldName,
      oldValue: e.oldValue,
      newValue: e.newValue,
      changeType: "update",
    })),
  });

  return NextResponse.json({ ok: true, record });
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const { id } = await params;

  const record = await prisma.punchRecord.findUnique({
    where: { id },
    include: { store: true, employee: true, edits: { orderBy: { editedAt: "desc" } } },
  });
  if (!record) {
    return NextResponse.json({ error: "見つかりません" }, { status: 404 });
  }
  return NextResponse.json({ record });
}
