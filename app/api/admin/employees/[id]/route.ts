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

  const { name, isActive } = await req.json();
  const data: { name?: string; isActive?: boolean } = {};
  if (typeof name === "string") data.name = name;
  if (typeof isActive === "boolean") data.isActive = isActive;

  const employee = await prisma.employee.update({ where: { id }, data });
  return NextResponse.json({
    ok: true,
    employee: { id: employee.id, name: employee.name, isActive: employee.isActive },
  });
}
