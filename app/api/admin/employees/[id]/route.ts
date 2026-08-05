import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/guard";
import { getD1 } from "@/lib/d1";
import { toSqliteDate } from "@/lib/d1-utils";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const { id } = await params;

  const { name, isActive } = await req.json();
  const assignments: string[] = [];
  const values: (string | number)[] = [];
  if (typeof name === "string") { assignments.push(`name = ?${values.length + 1}`); values.push(name); }
  if (typeof isActive === "boolean") { assignments.push(`isActive = ?${values.length + 1}`); values.push(isActive ? 1 : 0); }
  assignments.push(`updatedAt = ?${values.length + 1}`);
  values.push(toSqliteDate(new Date()));
  values.push(id);

  const db = getD1();
  const result = await db.prepare(`UPDATE "Employee" SET ${assignments.join(", ")} WHERE id = ?${values.length}`)
    .bind(...values).run();
  if (result.meta.changes === 0) {
    return NextResponse.json({ error: "従業員が見つかりません" }, { status: 404 });
  }
  const employee = await db.prepare('SELECT id, name, isActive FROM "Employee" WHERE id = ?1')
    .bind(id).first<{ id: string; name: string; isActive: number }>();
  return NextResponse.json({
    ok: true,
    employee: employee ? { id: employee.id, name: employee.name, isActive: Boolean(employee.isActive) } : null,
  });
}
