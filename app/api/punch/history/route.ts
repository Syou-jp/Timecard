import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/guard";
import { getD1 } from "@/lib/d1";
import { listPunchRecords } from "@/lib/d1-records";

export async function GET(req: NextRequest) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;
  if (auth.session.role !== "employee") {
    return NextResponse.json({ error: "権限がありません" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const startParam = searchParams.get("start");
  const endParam = searchParams.get("end");

  const records = await listPunchRecords(getD1(), {
    employeeId: auth.session.sub,
    start: startParam ? new Date(`${startParam}T00:00:00+09:00`) : null,
    end: endParam ? new Date(`${endParam}T23:59:59.999+09:00`) : null,
  });

  return NextResponse.json({ records });
}
