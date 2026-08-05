import { NextRequest, NextResponse } from "next/server";
import { createSessionToken, setSessionCookie } from "@/lib/auth";
import { getD1 } from "@/lib/d1";
import { checkLoginRateLimit, clearLoginRateLimit } from "@/lib/login-rate-limit";
import { verifyCloudflarePassword } from "@/lib/cloudflare-password";

export async function POST(req: NextRequest) {
  const { phone, password } = await req.json();
  if (!phone || !password) {
    return NextResponse.json({ error: "アカウントとパスワードを入力してください" }, { status: 400 });
  }

  const db = getD1();
  const clientIp = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for") ?? "unknown";
  const rateLimit = await checkLoginRateLimit(db, phone, clientIp, 5);
  if (!rateLimit.allowed) {
    return NextResponse.json({ error: "ログイン試行回数が多すぎます。15分後にもう一度お試しください" }, { status: 429 });
  }
  const admin = await db.prepare('SELECT id, phone, passwordHash, name FROM "Admin" WHERE phone = ?1 LIMIT 1').bind(phone).first<{
    id: string; phone: string; passwordHash: string; name: string;
  }>();
  if (!admin) {
    return NextResponse.json({ error: "アカウントまたはパスワードが正しくありません" }, { status: 401 });
  }

  let valid: boolean;
  try {
    valid = await verifyCloudflarePassword(password, admin.passwordHash);
  } catch (error) {
    console.error("Admin password verification service failed", error);
    return NextResponse.json({ error: "ログインサービスに接続できません。しばらくしてから再度お試しください。" }, { status: 503 });
  }
  if (!valid) {
    return NextResponse.json({ error: "アカウントまたはパスワードが正しくありません" }, { status: 401 });
  }
  await clearLoginRateLimit(db, rateLimit.keys);

  const token = await createSessionToken({
    sub: admin.id,
    role: "admin",
    name: admin.name,
  });
  await setSessionCookie(token);

  return NextResponse.json({ ok: true, name: admin.name });
}
