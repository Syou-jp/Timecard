export const PUNCH_TYPES = [
  "CLOCK_IN",
  "CLOCK_OUT",
  "BREAK_START",
  "BREAK_END",
  "OUT_START",
  "OUT_END",
] as const;

export type PunchType = (typeof PUNCH_TYPES)[number];

export const PUNCH_TYPE_LABEL_JA: Record<PunchType, string> = {
  CLOCK_IN: "出勤",
  CLOCK_OUT: "退勤",
  BREAK_START: "休憩入り",
  BREAK_END: "休憩戻り",
  OUT_START: "外出",
  OUT_END: "外出戻り",
};

export type PunchStatus =
  | "NOT_CLOCKED_IN"
  | "WORKING"
  | "ON_BREAK"
  | "OUT"
  | "CLOCKED_OUT";

export const PUNCH_STATUS_LABEL_JA: Record<PunchStatus, string> = {
  NOT_CLOCKED_IN: "未出勤",
  WORKING: "出勤中",
  ON_BREAK: "休憩中",
  OUT: "外出中",
  CLOCKED_OUT: "退勤済",
};

// ボード表示用の店舗カラー（森=緑、櫻=深いピンク）。未知の店舗名はグレー。
const STORE_COLORS: Record<string, string> = {
  森: "#15803d",
  櫻: "#c2185b",
};

export function storeColor(storeName: string | null | undefined): string {
  if (!storeName) return "#6b7280";
  return STORE_COLORS[storeName] ?? "#6b7280";
}

export function isPunchType(value: string): value is PunchType {
  return (PUNCH_TYPES as readonly string[]).includes(value);
}

export function deriveStatus(lastType: PunchType | null): PunchStatus {
  switch (lastType) {
    case null:
      return "NOT_CLOCKED_IN";
    case "CLOCK_IN":
    case "BREAK_END":
    case "OUT_END":
      return "WORKING";
    case "BREAK_START":
      return "ON_BREAK";
    case "OUT_START":
      return "OUT";
    case "CLOCK_OUT":
      return "CLOCKED_OUT";
  }
}

export function allowedNextTypes(status: PunchStatus): PunchType[] {
  switch (status) {
    case "NOT_CLOCKED_IN":
    case "CLOCKED_OUT":
      return ["CLOCK_IN"];
    case "WORKING":
      return ["CLOCK_OUT", "BREAK_START", "OUT_START"];
    case "ON_BREAK":
      return ["BREAK_END"];
    case "OUT":
      return ["OUT_END"];
  }
}

// M3: 兩點間球面距離（公尺），用來找最近店面
export function distanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}
