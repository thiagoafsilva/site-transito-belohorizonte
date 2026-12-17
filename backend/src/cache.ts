import type { CorridorPayload } from "./collector.js";
import { config } from "./config.js";

let cache: { payload: CorridorPayload; expiresAt: number } | null = null;

export function setCorridorCache(payload: CorridorPayload) {
  cache = {
    payload,
    expiresAt: Date.now() + config.cacheTtlMs,
  };
}

export function getCorridorCache(): CorridorPayload | null {
  if (!cache) return null;
  return cache.payload;
}

export function isCacheFresh(): boolean {
  return Boolean(cache && cache.expiresAt > Date.now());
}
