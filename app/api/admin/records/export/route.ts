import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/guard";
import { PUNCH_TYPE_LABEL_JA, PunchType } from "@/lib/punch-types";
import { formatJstDateTime } from "@/lib/date";
import { getD1 } from "@/lib/d1";
import { listPunchRecords } from "@/lib/d1-records";

function csvEscape(v: string) {
  if (/[",\n]/.test(v)) return `"${v.replace(/"/g, '""')}"`;
  return v;
}

export async function GET(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const startParam = searchParams.get("start");
  const endParam = searchParams.get("end");
  const employeeId = searchParams.get("employeeId");
  const storeId = searchParams.get("storeId");

  const records = await listPunchRecords(getD1(), {
    employeeId,
    storeId,
    start: startParam ? new Date(`${startParam}T00:00:00+09:00`) : null,
    end: endParam ? new Date(`${endParam}T23:59:59.999+09:00`) : null,
  }, "asc");

  const header = ["従業員名", "打刻種別", "日時", "店舗", "緯度", "経度"];
  const rows = records.map((r) => [
    r.employee.name,
    PUNCH_TYPE_LABEL_JA[r.type as PunchType] ?? r.type,
    formatJstDateTime(new Date(r.timestamp as string)),
    r.store?.name ?? "不明",
    r.latitude?.toString() ?? "",
    r.longitude?.toString() ?? "",
  ]);

  const csv = [header, ...rows].map((row) => row.map(csvEscape).join(",")).join("\n");
  const bom = "﻿"; // Excel 開啟中日文不亂碼

  return new NextResponse(bom + csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="punch-records.csv"`,
    },
  });
}
