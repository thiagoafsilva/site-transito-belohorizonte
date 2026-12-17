import {
  CENTRO,
  PAMPULHA,
  congestionLevel,
  config,
  type Direction,
  type Mode,
} from "./config.js";
import { canCallGoogle, recordGoogleCalls } from "./store.js";
import type { Snapshot } from "./store.js";

type RouteResult = {
  duration_sec: number;
  static_duration_sec: number;
  distance_m: number;
  polyline?: string;
  meta_json?: string;
};

function parseDuration(value?: string): number {
  if (!value) return 0;
  const n = Number(value.replace(/s$/, ""));
  return Number.isFinite(n) ? Math.round(n) : 0;
}

async function computeRoute(
  origin: { lat: number; lng: number },
  destination: { lat: number; lng: number },
  mode: Mode,
): Promise<RouteResult> {
  if (!config.googleMapsApiKey) {
    throw new Error("GOOGLE_MAPS_API_KEY missing");
  }
  if (!canCallGoogle()) {
    throw new Error("Daily Google free-tier call cap reached");
  }

  const travelMode = mode === "drive" ? "DRIVE" : "TRANSIT";
  const body: Record<string, unknown> = {
    origin: { location: { latLng: { latitude: origin.lat, longitude: origin.lng } } },
    destination: {
      location: { latLng: { latitude: destination.lat, longitude: destination.lng } },
    },
    travelMode,
    languageCode: "pt-BR",
  };
  if (mode === "drive") {
    // Closer to the Google Maps app estimate (Pro SKU).
    // Avoid departureTime/trafficModel here — they caused HTTP 400 on this key/project.
    body.routingPreference = "TRAFFIC_AWARE_OPTIMAL";
  }

  const fieldMask =
    mode === "drive"
      ? "routes.duration,routes.staticDuration,routes.distanceMeters,routes.polyline.encodedPolyline"
      : "routes.duration,routes.staticDuration,routes.distanceMeters,routes.legs.steps.transitDetails";

  const res = await fetch(
    "https://routes.googleapis.com/directions/v2:computeRoutes",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": config.googleMapsApiKey,
        "X-Goog-FieldMask": fieldMask,
      },
      body: JSON.stringify(body),
    },
  );

  recordGoogleCalls(1);

  if (!res.ok) {
    const status = res.status;
    throw new Error(`Google Routes HTTP ${status}`);
  }

  const data = (await res.json()) as {
    routes?: Array<{
      duration?: string;
      staticDuration?: string;
      distanceMeters?: number;
      polyline?: { encodedPolyline?: string };
      legs?: Array<{
        steps?: Array<{
          transitDetails?: {
            transitLine?: { nameShort?: string; name?: string };
          };
        }>;
      }>;
    }>;
  };

  const route = data.routes?.[0];
  if (!route) throw new Error("Google Routes empty");

  const duration_sec = parseDuration(route.duration);
  const static_duration_sec =
    parseDuration(route.staticDuration) || duration_sec;

  let meta_json: string | undefined;
  if (mode === "transit") {
    const lines = (route.legs ?? [])
      .flatMap((l) => l.steps ?? [])
      .map((s) => s.transitDetails?.transitLine?.nameShort || s.transitDetails?.transitLine?.name)
      .filter(Boolean);
    meta_json = JSON.stringify({ lines: [...new Set(lines)], source: "google" });
  } else {
    meta_json = JSON.stringify({ source: "google" });
  }

  return {
    duration_sec,
    static_duration_sec,
    distance_m: route.distanceMeters ?? 0,
    polyline: route.polyline?.encodedPolyline,
    meta_json,
  };
}

export async function fetchLiveSnapshots(
  now = new Date(),
): Promise<Omit<Snapshot, "id">[]> {
  const pairs: { direction: Direction; origin: typeof PAMPULHA; dest: typeof CENTRO }[] = [
    { direction: "pampulha_centro", origin: PAMPULHA, dest: CENTRO },
    { direction: "centro_pampulha", origin: CENTRO, dest: PAMPULHA },
  ];
  const modes: Mode[] = ["drive", "transit"];
  const recorded_at = now.toISOString();
  const rows: Omit<Snapshot, "id">[] = [];

  for (const pair of pairs) {
    for (const mode of modes) {
      const r = await computeRoute(pair.origin, pair.dest, mode);
      const delay_ratio =
        Math.round(
          (r.duration_sec / Math.max(r.static_duration_sec, 1)) * 100,
        ) / 100;
      rows.push({
        recorded_at,
        direction: pair.direction,
        mode,
        duration_sec: r.duration_sec,
        static_duration_sec: r.static_duration_sec,
        distance_m: r.distance_m,
        delay_ratio,
        congestion: congestionLevel(delay_ratio),
        polyline: r.polyline,
        meta_json: r.meta_json,
      });
    }
  }
  return rows;
}
