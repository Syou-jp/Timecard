import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/guard";
import { nearestStoreId } from "@/lib/nearest-store";
import { getD1 } from "@/lib/d1";
import { StoreRow, toSqliteDate } from "@/lib/d1-utils";

// 打刻とは関係なく「現在地」だけを更新するエンドポイント。
// 出勤ステータスには一切影響しない（PunchRecord を作らない）。
export async function POST(req: NextRequest) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;
  if (auth.session.role !== "employee") {
    return NextResponse.json({ error: "権限がありません" }, { status: 403 });
  }

  const { latitude, longitude } = (await req.json()) as {
    latitude?: number;
    longitude?: number;
  };

  if (typeof latitude !== "number" || typeof longitude !== "number") {
    return NextResponse.json({ error: "位置情報が取得できませんでした" }, { status: 400 });
  }

  const db = getD1();
  const stores = (await db.prepare('SELECT * FROM "Store"').all<StoreRow>()).results;
  const storeId = nearestStoreId(stores, latitude, longitude);
  const now = toSqliteDate(new Date());
  await db.prepare(`UPDATE "Employee" SET currentStoreId = ?1, currentLatitude = ?2,
    currentLongitude = ?3, locationUpdatedAt = ?4, updatedAt = ?4 WHERE id = ?5`)
    .bind(storeId, latitude, longitude, now, auth.session.sub).run();
  const store = storeId
    ? await db.prepare('SELECT name FROM "Store" WHERE id = ?1').bind(storeId).first<{ name: string }>()
    : null;

  return NextResponse.json({
    ok: true,
    currentStoreName: store?.name ?? null,
  });
}
