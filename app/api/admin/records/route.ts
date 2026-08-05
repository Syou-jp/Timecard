import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/guard";
import { isPunchType } from "@/lib/punch-types";
import { getD1 } from "@/lib/d1";
import { findPunchRecord, listPunchRecords } from "@/lib/d1-records";
import { createId, toSqliteDate } from "@/lib/d1-utils";

export async function GET(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const startParam = searchParams.get("start");
  const endParam = searchParams.get("end");
  const employeeId = searchParams.get("employeeId");
  const storeId = searchParams.get("storeId");

  const records = await listPunchRecords(getD1(), {
    employeeId,
    storeId,
    start: startParam ? new Date(`${startParam}T00:00:00+09:00`) : null,
    end: endParam ? new Date(`${endParam}T23:59:59.999+09:00`) : null,
  }, "desc", 500);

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

  const parsedTimestamp = new Date(timestamp);
  if (Number.isNaN(parsedTimestamp.getTime())) {
    return NextResponse.json({ error: "日時が正しくありません" }, { status: 400 });
  }
  const db = getD1();
  const recordId = createId("punch");
  const auditId = createId("audit");
  const now = toSqliteDate(new Date());
  await db.prepare(`INSERT INTO "PunchRecord"
      (id, employeeId, type, timestamp, latitude, longitude, storeId, createdAt)
      VALUES (?1, ?2, ?3, ?4, NULL, NULL, ?5, ?6)`)
      .bind(recordId, employeeId, type, toSqliteDate(parsedTimestamp), storeId ?? null, now).run();
  await db.prepare(`INSERT INTO "PunchEditAudit"
      (id, punchRecordId, editedBy, editedAt, fieldName, oldValue, newValue, changeType)
      VALUES (?1, ?2, ?3, ?4, '*', NULL, ?5, 'create')`)
      .bind(auditId, recordId, auth.session.sub, now, JSON.stringify({ employeeId, type, timestamp, storeId })).run();
  const record = await findPunchRecord(db, recordId);

  return NextResponse.json({ ok: true, record });
}
