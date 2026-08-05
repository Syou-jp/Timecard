import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/guard";
import { hashCloudflarePassword } from "@/lib/cloudflare-password";
import { getD1 } from "@/lib/d1";
import { createId, sqliteDateToIso, toSqliteDate } from "@/lib/d1-utils";

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const result = await getD1().prepare(`
    SELECT id, name, phone, isActive, createdAt
    FROM "Employee" ORDER BY datetime(createdAt) DESC`).all<{
      id: string; name: string; phone: string; isActive: number; createdAt: string;
    }>();
  const employees = result.results.map((employee) => ({
    ...employee,
    isActive: Boolean(employee.isActive),
    createdAt: sqliteDateToIso(employee.createdAt),
  }));
  return NextResponse.json({ employees });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { name, phone, password } = await req.json();
  if (!name || !phone || !password) {
    return NextResponse.json({ error: "入力内容が不正です" }, { status: 400 });
  }

  const db = getD1();
  const existing = await db.prepare('SELECT id FROM "Employee" WHERE phone = ?1 LIMIT 1').bind(phone).first();
  if (existing) {
    return NextResponse.json({ error: "このアカウントは既に登録されています" }, { status: 409 });
  }

  const passwordHash = await hashCloudflarePassword(password);
  const employee = { id: createId("emp"), name, phone };
  const now = toSqliteDate(new Date());
  await db.prepare(`
    INSERT INTO "Employee" (id, phone, passwordHash, name, isActive, createdAt, updatedAt)
    VALUES (?1, ?2, ?3, ?4, 1, ?5, ?5)`)
    .bind(employee.id, phone, passwordHash, name, now).run();

  return NextResponse.json({ ok: true, employee: { id: employee.id, name: employee.name } });
}
