import {
  CENTRO,
  PAMPULHA,
  congestionLevel,
  type Direction,
  type Mode,
} from "./config.js";
import type { Snapshot } from "./store.js";

/** Hourly BH-like rush pattern (America/Sao_Paulo) — free, no Google calls */
function rushFactor(date = new Date()): number {
  const hour = Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Sao_Paulo",
      hour: "numeric",
      hour12: false,
    }).format(date),
  );
  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    weekday: "short",
  }).format(date);
  const weekend = weekday === "Sat" || weekday === "Sun";

  if (weekend) {
    if (hour >= 11 && hour <= 14) return 1.18;
    if (hour >= 17 && hour <= 20) return 1.25;
    return 1.05;
  }
  if (hour >= 7 && hour <= 9) return 1.55;
  if (hour >= 17 && hour <= 19) return 1.7;
  if (hour >= 11 && hour <= 13) return 1.28;
  if (hour >= 21 || hour <= 5) return 1.02;
  return 1.12;
}

function haversineMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function encodePolyline(points: { lat: number; lng: number }[]): string {
  let lastLat = 0;
  let lastLng = 0;
  let result = "";
  const encode = (num: number) => {
    let s = num < 0 ? ~(num << 1) : num << 1;
    let out = "";
    while (s >= 0x20) {
      out += String.fromCharCode((0x20 | (s & 0x1f)) + 63);
      s >>= 5;
    }
    out += String.fromCharCode(s + 63);
    return out;
  };
  for (const p of points) {
    const lat = Math.round(p.lat * 1e5);
    const lng = Math.round(p.lng * 1e5);
    result += encode(lat - lastLat) + encode(lng - lastLng);
    lastLat = lat;
    lastLng = lng;
  }
  return result;
}

const MID = { lat: -19.89, lng: -43.955 };

export function buildMockSnapshots(now = new Date()): Omit<Snapshot, "id">[] {
  const factor = rushFactor(now);
  const distance = Math.round(haversineMeters(PAMPULHA, CENTRO) * 1.25);
  const recorded_at = now.toISOString();
  const polyline = encodePolyline([PAMPULHA, MID, CENTRO]);

  const rows: Omit<Snapshot, "id">[] = [];
  const directions: Direction[] = ["pampulha_centro", "centro_pampulha"];
  const modes: Mode[] = ["drive", "transit"];

  for (const direction of directions) {
    for (const mode of modes) {
      const dirBias =
        direction === "pampulha_centro" && factor > 1.3 ? 1.08 : 1;
      const baseDrive = 22 * 60;
      const baseTransit = 38 * 60;
      const static_duration_sec = mode === "drive" ? baseDrive : baseTransit;
      const duration_sec = Math.round(
        static_duration_sec *
          (mode === "drive" ? factor * dirBias : 1 + (factor - 1) * 0.35),
      );
      const delay_ratio =
        Math.round((duration_sec / static_duration_sec) * 100) / 100;
      rows.push({
        recorded_at,
        direction,
        mode,
        duration_sec,
        static_duration_sec,
        distance_m: mode === "drive" ? distance : Math.round(distance * 1.1),
        delay_ratio,
        congestion: congestionLevel(delay_ratio),
        polyline: mode === "drive" ? polyline : undefined,
        meta_json:
          mode === "transit"
            ? JSON.stringify({
                summary: "Linhas municipais + conexão centro",
                source: "mock",
              })
            : JSON.stringify({ source: "mock" }),
      });
    }
  }
  return rows;
}
