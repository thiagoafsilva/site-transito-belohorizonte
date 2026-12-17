import { CENTRO, PAMPULHA, config } from "./config.js";
import { setCorridorCache } from "./cache.js";
import { fetchLiveSnapshots } from "./googleRoutes.js";
import { buildMockSnapshots } from "./mockTraffic.js";
import { insertSnapshots, type Snapshot } from "./store.js";

export type CorridorPayload = {
  updated_at: string;
  stale: boolean;
  source: "mock" | "google";
  points: {
    pampulha: { lat: number; lng: number; label: string };
    centro: { lat: number; lng: number; label: string };
  };
  legs: Array<{
    direction: Snapshot["direction"];
    drive: Snapshot | null;
    transit: Snapshot | null;
  }>;
};

function toPayload(
  snaps: Snapshot[],
  source: "mock" | "google",
  stale = false,
): CorridorPayload {
  const dirs = ["pampulha_centro", "centro_pampulha"] as const;
  return {
    updated_at: snaps[0]?.recorded_at ?? new Date().toISOString(),
    stale,
    source,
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

export async function runCollection(): Promise<CorridorPayload> {
  let rows: Omit<Snapshot, "id">[];
  let source: "mock" | "google" = "mock";

  const allowGoogle =
    !config.useMockTraffic && Boolean(config.googleMapsApiKey);

  if (allowGoogle) {
    try {
      rows = await fetchLiveSnapshots();
      source = "google";
    } catch (err) {
      console.error("[collector] Google failed, falling back to mock", {
        status: err instanceof Error ? err.message : "error",
      });
      rows = buildMockSnapshots();
      source = "mock";
    }
  } else {
    rows = buildMockSnapshots();
  }

  let inserted;
  try {
    inserted = insertSnapshots(rows);
  } catch (err) {
    console.error("[collector] persist failed; serving in-memory only", {
      status: err instanceof Error ? err.message : "error",
    });
    inserted = rows.map((row, i) => ({ ...row, id: i + 1 }));
  }
  const payload = toPayload(inserted, source, false);
  setCorridorCache(payload);
  return payload;
}
