import { distanceMeters } from "./punch-types";

// 屋内での GPS のずれを考慮しつつ、店舗から離れた場所を誤判定しない範囲。
export const STORE_MATCH_RADIUS_METERS = 300;

export function nearestStoreId(
  stores: { id: string; latitude: number; longitude: number }[],
  latitude: number,
  longitude: number,
  maxDistanceMeters = STORE_MATCH_RADIUS_METERS
): string | null {
  let nearest: { id: string; dist: number } | null = null;
  for (const store of stores) {
    const dist = distanceMeters(latitude, longitude, store.latitude, store.longitude);
    if (!nearest || dist < nearest.dist) {
      nearest = { id: store.id, dist };
    }
  }
  if (!nearest || nearest.dist > maxDistanceMeters) return null;
  return nearest.id;
}
