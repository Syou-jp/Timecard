import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/guard";
import { hashCloudflarePassword } from "@/lib/cloudflare-password";
import { getD1 } from "@/lib/d1";
import { toSqliteDate } from "@/lib/d1-utils";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const { id } = await params;

  const { password } = await req.json();
  if (!password || password.length < 4) {
    return NextResponse.json({ error: "パスワードは4文字以上で入力してください" }, { status: 400 });
  }

  const passwordHash = await hashCloudflarePassword(password);
  const result = await getD1().prepare(`
    UPDATE "Employee" SET passwordHash = ?1, updatedAt = ?2 WHERE id = ?3`)
    .bind(passwordHash, toSqliteDate(new Date()), id).run();
  if (result.meta.changes === 0) {
    return NextResponse.json({ error: "従業員が見つかりません" }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
