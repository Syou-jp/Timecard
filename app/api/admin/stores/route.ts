import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/guard";
import { requireSession } from "@/lib/guard";
import { getD1 } from "@/lib/d1";
import { createId, serializeStore, StoreRow, toSqliteDate } from "@/lib/d1-utils";

export async function GET() {
  // 打卡畫面(employee)也需要讀店面清單以外的用途不多，但目前只有 admin 使用；一般員工不需要看
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const result = await getD1().prepare('SELECT * FROM "Store" ORDER BY name ASC').all<StoreRow>();
  const stores = result.results.map(serializeStore);
  return NextResponse.json({ stores });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { name, latitude, longitude } = await req.json();
  if (!name || typeof latitude !== "number" || typeof longitude !== "number") {
    return NextResponse.json({ error: "入力内容が不正です" }, { status: 400 });
  }

  const db = getD1();
  const id = createId("store");
  const now = toSqliteDate(new Date());
  await db.prepare(`
    INSERT INTO "Store" (id, name, latitude, longitude, createdAt, updatedAt)
    VALUES (?1, ?2, ?3, ?4, ?5, ?5)`)
    .bind(id, name, latitude, longitude, now).run();
  const row = await db.prepare('SELECT * FROM "Store" WHERE id = ?1').bind(id).first<StoreRow>();
  const store = row ? serializeStore(row) : null;
  return NextResponse.json({ ok: true, store });
}
