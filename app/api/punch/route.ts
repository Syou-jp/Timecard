import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/guard";
import { allowedNextTypes, deriveStatus, isPunchType } from "@/lib/punch-types";
import { nearestStoreId } from "@/lib/nearest-store";
import { jstDayRange } from "@/lib/date";
import { getD1 } from "@/lib/d1";
import { findPunchRecord, listPunchRecords } from "@/lib/d1-records";
import { createId, sqliteDateToIso, StoreRow, toSqliteDate } from "@/lib/d1-utils";

export async function GET() {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;
  if (auth.session.role !== "employee") {
    return NextResponse.json({ error: "権限がありません" }, { status: 403 });
  }

  const employeeId = auth.session.sub;
  const db = getD1();
  const [lastRecord, employee] = await Promise.all([
    db.prepare(`SELECT type FROM "PunchRecord" WHERE employeeId = ?1
      ORDER BY datetime(timestamp) DESC LIMIT 1`).bind(employeeId).first<{ type: string }>(),
    db.prepare(`SELECT e.name, e.locationUpdatedAt, s.name AS currentStoreName
      FROM "Employee" e LEFT JOIN "Store" s ON s.id = e.currentStoreId
      WHERE e.id = ?1`).bind(employeeId).first<{
        name: string; locationUpdatedAt: string | null; currentStoreName: string | null;
      }>(),
  ]);

  const { start, end } = jstDayRange();
  const todayRecords = await listPunchRecords(db, { employeeId, start, end }, "asc");

  const status = deriveStatus(
    lastRecord && isPunchType(lastRecord.type) ? lastRecord.type : null
  );

  return NextResponse.json({
    status,
    allowedTypes: allowedNextTypes(status),
    todayRecords,
    currentStoreName: employee?.currentStoreName ?? null,
    locationUpdatedAt: sqliteDateToIso(employee?.locationUpdatedAt),
    employeeName: employee?.name ?? null,
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;
  if (auth.session.role !== "employee") {
    return NextResponse.json({ error: "権限がありません" }, { status: 403 });
  }

  const employeeId = auth.session.sub;
  const body = await req.json();
  const { type, latitude, longitude } = body as {
    type: string;
    latitude?: number | null;
    longitude?: number | null;
  };

  if (!isPunchType(type)) {
    return NextResponse.json({ error: "不正な打刻種別です" }, { status: 400 });
  }

  const db = getD1();
  const lastRecord = await db.prepare(`SELECT type FROM "PunchRecord" WHERE employeeId = ?1
    ORDER BY datetime(timestamp) DESC LIMIT 1`).bind(employeeId).first<{ type: string }>();
  const status = deriveStatus(
    lastRecord && isPunchType(lastRecord.type) ? lastRecord.type : null
  );
  const allowed = allowedNextTypes(status);
  if (!allowed.includes(type)) {
    return NextResponse.json(
      { error: "現在の状態ではこの操作はできません" },
      { status: 409 }
    );
  }

  let storeId: string | null = null;
  const hasGps = typeof latitude === "number" && typeof longitude === "number";
  if (hasGps) {
    const stores = (await db.prepare('SELECT * FROM "Store"').all<StoreRow>()).results;
    storeId = nearestStoreId(stores, latitude as number, longitude as number);
  }

  const recordId = createId("punch");
  const now = toSqliteDate(new Date());
  await db.prepare(`
    INSERT INTO "PunchRecord" (id, employeeId, type, timestamp, latitude, longitude, storeId, createdAt)
    VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?4)`)
    .bind(recordId, employeeId, type, now, latitude ?? null, longitude ?? null, storeId).run();

  // 打刻時に GPS が取れていれば「現在地」も一緒に更新する
  // （取れなかった場合は前回までの現在地をそのまま残す）
  if (hasGps) {
    await db.prepare(`
      UPDATE "Employee" SET currentStoreId = ?1, currentLatitude = ?2,
        currentLongitude = ?3, locationUpdatedAt = ?4, updatedAt = ?4
      WHERE id = ?5`).bind(storeId, latitude, longitude, now, employeeId).run();
  }
  const record = await findPunchRecord(db, recordId);

  return NextResponse.json({ ok: true, record });
}
