import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/guard";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const { id } = await params;

  const { name, latitude, longitude } = await req.json();
  const data: { name?: string; latitude?: number; longitude?: number } = {};
  if (typeof name === "string") data.name = name;
  if (typeof latitude === "number") data.latitude = latitude;
  if (typeof longitude === "number") data.longitude = longitude;

  const store = await prisma.store.update({ where: { id }, data });
  return NextResponse.json({ ok: true, store });
}
