import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/guard";
import { isPunchType } from "@/lib/punch-types";
import { getD1 } from "@/lib/d1";
import { findPunchRecord } from "@/lib/d1-records";
import { createId, sqliteDateToIso, toSqliteDate } from "@/lib/d1-utils";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const { id } = await params;

  const db = getD1();
  const existing = await findPunchRecord(db, id);
  if (!existing) {
    return NextResponse.json({ error: "見つかりません" }, { status: 404 });
  }

  const body = await req.json();
  const { type, timestamp, storeId } = body as {
    type?: string;
    timestamp?: string;
    storeId?: string | null;
  };

  const assignments: string[] = [];
  const values: (string | null)[] = [];
  const auditEntries: { fieldName: string; oldValue: string | null; newValue: string | null }[] = [];

  if (type !== undefined && type !== existing.type) {
    if (!isPunchType(type)) {
      return NextResponse.json({ error: "不正な打刻種別です" }, { status: 400 });
    }
    assignments.push(`type = ?${values.length + 1}`);
    values.push(type);
    auditEntries.push({ fieldName: "type", oldValue: existing.type, newValue: type });
  }

  if (timestamp !== undefined) {
    const newTs = new Date(timestamp);
    if (Number.isNaN(newTs.getTime())) {
      return NextResponse.json({ error: "日時が正しくありません" }, { status: 400 });
    }
    const existingTimestamp = new Date(existing.timestamp as string);
    if (newTs.getTime() !== existingTimestamp.getTime()) {
      assignments.push(`timestamp = ?${values.length + 1}`);
      values.push(toSqliteDate(newTs));
      auditEntries.push({
        fieldName: "timestamp",
        oldValue: existingTimestamp.toISOString(),
        newValue: newTs.toISOString(),
      });
    }
  }

  if (storeId !== undefined && storeId !== existing.storeId) {
    assignments.push(`storeId = ?${values.length + 1}`);
    values.push(storeId);
    auditEntries.push({
      fieldName: "storeId",
      oldValue: existing.storeId,
      newValue: storeId,
    });
  }

  if (auditEntries.length === 0) {
    return NextResponse.json({ ok: true, record: existing });
  }

  values.push(id);
  await db.prepare(`UPDATE "PunchRecord" SET ${assignments.join(", ")} WHERE id = ?${values.length}`)
    .bind(...values).run();
  const editedAt = toSqliteDate(new Date());
  for (const entry of auditEntries) {
    await db.prepare(`INSERT INTO "PunchEditAudit"
      (id, punchRecordId, editedBy, editedAt, fieldName, oldValue, newValue, changeType)
      VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 'update')`)
      .bind(createId("audit"), id, auth.session.sub, editedAt, entry.fieldName, entry.oldValue, entry.newValue).run();
  }
  const record = await findPunchRecord(db, id);

  return NextResponse.json({ ok: true, record });
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const { id } = await params;

  const db = getD1();
  const record = await findPunchRecord(db, id);
  if (!record) {
    return NextResponse.json({ error: "見つかりません" }, { status: 404 });
  }
  const auditResult = await db.prepare(`SELECT * FROM "PunchEditAudit"
    WHERE punchRecordId = ?1 ORDER BY datetime(editedAt) DESC`).bind(id).all<{
      id: string; punchRecordId: string; editedBy: string; editedAt: string;
      fieldName: string; oldValue: string | null; newValue: string | null; changeType: string;
    }>();
  return NextResponse.json({
    record: {
      ...record,
      edits: auditResult.results.map((entry) => ({ ...entry, editedAt: sqliteDateToIso(entry.editedAt) })),
    },
  });
}
