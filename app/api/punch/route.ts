import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/guard";
import { allowedNextTypes, deriveStatus, isPunchType } from "@/lib/punch-types";
import { nearestStoreId } from "@/lib/nearest-store";
import { jstDayRange } from "@/lib/date";

export async function GET() {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;
  if (auth.session.role !== "employee") {
    return NextResponse.json({ error: "権限がありません" }, { status: 403 });
  }

  const employeeId = auth.session.sub;
  const [lastRecord, employee] = await Promise.all([
    prisma.punchRecord.findFirst({
      where: { employeeId },
      orderBy: { timestamp: "desc" },
    }),
    prisma.employee.findUnique({
      where: { id: employeeId },
      include: { currentStore: true },
    }),
  ]);

  const { start, end } = jstDayRange();
  const todayRecords = await prisma.punchRecord.findMany({
    where: { employeeId, timestamp: { gte: start, lte: end } },
    orderBy: { timestamp: "asc" },
    include: { store: true },
  });

  const status = deriveStatus(
    lastRecord && isPunchType(lastRecord.type) ? lastRecord.type : null
  );

  return NextResponse.json({
    status,
    allowedTypes: allowedNextTypes(status),
    todayRecords,
    currentStoreName: employee?.currentStore?.name ?? null,
    locationUpdatedAt: employee?.locationUpdatedAt ?? null,
    employeeName: employee?.name ?? null,
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;
  if (auth.session.role !== "employee") {
    return NextResponse.json({ error: "権限がありません" }, { status: 403 });
  }

  const employeeId = auth.session.sub;
  const body = await req.json();
  const { type, latitude, longitude } = body as {
    type: string;
    latitude?: number | null;
    longitude?: number | null;
  };

  if (!isPunchType(type)) {
    return NextResponse.json({ error: "不正な打刻種別です" }, { status: 400 });
  }

  const lastRecord = await prisma.punchRecord.findFirst({
    where: { employeeId },
    orderBy: { timestamp: "desc" },
  });
  const status = deriveStatus(
    lastRecord && isPunchType(lastRecord.type) ? lastRecord.type : null
  );
  const allowed = allowedNextTypes(status);
  if (!allowed.includes(type)) {
    return NextResponse.json(
      { error: "現在の状態ではこの操作はできません" },
      { status: 409 }
    );
  }

  let storeId: string | null = null;
  const hasGps = typeof latitude === "number" && typeof longitude === "number";
  if (hasGps) {
    const stores = await prisma.store.findMany();
    storeId = nearestStoreId(stores, latitude as number, longitude as number);
  }

  const record = await prisma.punchRecord.create({
    data: {
      employeeId,
      type,
      timestamp: new Date(),
      latitude: latitude ?? null,
      longitude: longitude ?? null,
      storeId,
    },
    include: { store: true },
  });

  // 打刻時に GPS が取れていれば「現在地」も一緒に更新する
  // （取れなかった場合は前回までの現在地をそのまま残す）
  if (hasGps) {
    await prisma.employee.update({
      where: { id: employeeId },
      data: {
        currentStoreId: storeId,
        currentLatitude: latitude,
        currentLongitude: longitude,
        locationUpdatedAt: new Date(),
      },
    });
  }

  return NextResponse.json({ ok: true, record });
}
