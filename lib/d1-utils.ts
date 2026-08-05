export function createId(prefix: string) {
  return `${prefix}-${crypto.randomUUID()}`;
}

export function toSqliteDate(value: Date) {
  return value.toISOString().replace("T", " ").replace("Z", "");
}

export function sqliteDateToIso(value: string | null | undefined) {
  if (!value) return null;
  const normalized = value.includes("T") ? value : `${value.replace(" ", "T")}Z`;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? value : date.toISOString();
}

export type StoreRow = {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  createdAt: string;
  updatedAt: string;
};

export function serializeStore(store: StoreRow) {
  return {
    ...store,
    createdAt: sqliteDateToIso(store.createdAt),
    updatedAt: sqliteDateToIso(store.updatedAt),
  };
}
