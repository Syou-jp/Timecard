import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/guard";
import { nearestStoreId } from "@/lib/nearest-store";

// 打刻とは関係なく「現在地」だけを更新するエンドポイント。
// 出勤ステータスには一切影響しない（PunchRecord を作らない）。
export async function POST(req: NextRequest) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;
  if (auth.session.role !== "employee") {
    return NextResponse.json({ error: "権限がありません" }, { status: 403 });
  }

  const { latitude, longitude } = (await req.json()) as {
    latitude?: number;
    longitude?: number;
  };

  if (typeof latitude !== "number" || typeof longitude !== "number") {
    return NextResponse.json({ error: "位置情報が取得できませんでした" }, { status: 400 });
  }

  const stores = await prisma.store.findMany();
  const storeId = nearestStoreId(stores, latitude, longitude);

  const employee = await prisma.employee.update({
    where: { id: auth.session.sub },
    data: {
      currentStoreId: storeId,
      currentLatitude: latitude,
      currentLongitude: longitude,
      locationUpdatedAt: new Date(),
    },
    include: { currentStore: true },
  });

  return NextResponse.json({
    ok: true,
    currentStoreName: employee.currentStore?.name ?? null,
  });
}
