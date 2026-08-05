// 兩店位於日本，統一以 JST（Asia/Tokyo）為「今天」的邊界，不受伺服器所在時區影響
const TZ = "Asia/Tokyo";

export function jstDateString(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: TZ }).format(date);
}

export function jstDayRange(base: Date = new Date()) {
  const dateStr = jstDateString(base);
  const start = new Date(`${dateStr}T00:00:00+09:00`);
  const end = new Date(`${dateStr}T23:59:59.999+09:00`);
  return { start, end, dateStr };
}

export function formatJstTime(date: Date): string {
  return new Intl.DateTimeFormat("ja-JP", {
    timeZone: TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

export function formatJstDateTime(date: Date): string {
  return new Intl.DateTimeFormat("ja-JP", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}
