import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/guard";
import { getD1 } from "@/lib/d1";
import { serializeStore, StoreRow, toSqliteDate } from "@/lib/d1-utils";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const { id } = await params;

  const { name, latitude, longitude } = await req.json();
  const assignments: string[] = [];
  const values: (string | number)[] = [];
  if (typeof name === "string") { assignments.push(`name = ?${values.length + 1}`); values.push(name); }
  if (typeof latitude === "number") { assignments.push(`latitude = ?${values.length + 1}`); values.push(latitude); }
  if (typeof longitude === "number") { assignments.push(`longitude = ?${values.length + 1}`); values.push(longitude); }
  assignments.push(`updatedAt = ?${values.length + 1}`);
  values.push(toSqliteDate(new Date()));
  values.push(id);

  const db = getD1();
  const result = await db.prepare(`UPDATE "Store" SET ${assignments.join(", ")} WHERE id = ?${values.length}`)
    .bind(...values).run();
  if (result.meta.changes === 0) {
    return NextResponse.json({ error: "店舗が見つかりません" }, { status: 404 });
  }
  const row = await db.prepare('SELECT * FROM "Store" WHERE id = ?1').bind(id).first<StoreRow>();
  const store = row ? serializeStore(row) : null;
  return NextResponse.json({ ok: true, store });
}
