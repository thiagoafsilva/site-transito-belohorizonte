import { getCorridorCache } from "./cache.js";
import {
  CENTRO,
  PAMPULHA,
  config,
  type Direction,
} from "./config.js";
import type { CorridorPayload } from "./collector.js";
import { latestByDirectionMode } from "./store.js";

export function readCorridor(): CorridorPayload | null {
  const cached = getCorridorCache();
  if (cached) {
    const ageMs = Date.now() - new Date(cached.updated_at).getTime();
    if (ageMs <= config.cacheTtlMs) return cached;
  }

  const snaps = latestByDirectionMode();
  if (!snaps.length) return null;

  const dirs: Direction[] = ["pampulha_centro", "centro_pampulha"];
  const ageMs =
    Date.now() - new Date(snaps[0]!.recorded_at).getTime();
  const stale = ageMs > config.cacheTtlMs;

  return {
    updated_at: snaps[0]!.recorded_at,
    stale,
    source: snaps[0]!.meta_json?.includes("google") ? "google" : "mock",
    points: {
      pampulha: { ...PAMPULHA },
      centro: { ...CENTRO },
    },
    legs: dirs.map((direction) => ({
      direction,
      drive:
        snaps.find((s) => s.direction === direction && s.mode === "drive") ??
        null,
      transit:
        snaps.find((s) => s.direction === direction && s.mode === "transit") ??
        null,
    })),
  };
}
