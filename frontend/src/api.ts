const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(
  /\/$/,
  "",
) ?? "";

export type Congestion = "livre" | "moderado" | "intenso";

export type Snapshot = {
  recorded_at: string;
  direction: "pampulha_centro" | "centro_pampulha";
  mode: "drive" | "transit";
  duration_sec: number;
  static_duration_sec: number;
  distance_m: number;
  delay_ratio: number;
  congestion: Congestion;
  polyline?: string;
};

export type CorridorResponse = {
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

export type Peak = {
  day: string;
  direction: Snapshot["direction"];
  peak_at: string;
  duration_sec: number;
  delay_ratio: number;
  congestion: Congestion;
};

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`);
  if (!res.ok) throw new Error("request_failed");
  return res.json() as Promise<T>;
}

export function fetchCorridor() {
  return getJson<CorridorResponse>("/api/corridor");
}

export function fetchPeaks(days = 14) {
  return getJson<{ days: number; peaks: Peak[] }>(`/api/peaks?days=${days}`);
}

export function formatDuration(sec: number): string {
  const m = Math.round(sec / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return `${h} h ${rem} min`;
}

export function directionLabel(d: Snapshot["direction"]): string {
  return d === "pampulha_centro"
    ? "Pampulha → Centro"
    : "Centro → Pampulha";
}
