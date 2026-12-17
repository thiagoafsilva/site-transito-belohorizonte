import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

dotenv.config({ path: path.resolve(process.cwd(), ".env") });
dotenv.config({ path: path.resolve(process.cwd(), "../.env") });

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Encontro Av. Otacílio Negrão de Lima × Av. Braúnas (Pampulha / Bandeirantes).
 * Geocoded via OSM Nominatim — more precise than the previous approx pin.
 */
export const PAMPULHA = {
  lat: -19.85298,
  lng: -44.00629,
  label: "Otacílio × Braúnas",
};

/** Obelisco / Praça Sete de Setembro (Centro) */
export const CENTRO = {
  lat: -19.9191023,
  lng: -43.9385851,
  label: "Praça Sete",
};

/** Bump to invalidate persisted history on deploy */
export const STORE_VERSION = 2;

export const config = {
  port: Number(process.env.PORT ?? 8787),
  nodeEnv: process.env.NODE_ENV ?? "development",
  corsOrigin: process.env.CORS_ORIGIN ?? "http://localhost:5173",
  databasePath: process.env.VERCEL
    ? process.env.DATABASE_PATH?.startsWith("/tmp/")
      ? process.env.DATABASE_PATH
      : "/tmp/traffic.json"
    : (process.env.DATABASE_PATH ??
      path.join(__dirname, "..", "data", "traffic.json")),
  collectorCron: process.env.COLLECTOR_CRON ?? "*/15 * * * *",
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS ?? 60_000),
  rateLimitMax: Number(process.env.RATE_LIMIT_MAX ?? 60),
  googleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY?.trim() ?? "",
  useMockTraffic: !(
    process.env.USE_MOCK_TRAFFIC === "false" &&
    Boolean(process.env.GOOGLE_MAPS_API_KEY?.trim())
  ),
  // ~15 min × 4 calls (2 sentidos × drive+transit) ≈ 384/dia — monitor free tier
  maxGoogleCallsPerDay: Number(process.env.MAX_GOOGLE_CALLS_PER_DAY ?? 400),
  cacheTtlMs: Number(process.env.CACHE_TTL_MS ?? 15 * 60 * 1000),
};

export type Direction = "pampulha_centro" | "centro_pampulha";
export type Mode = "drive" | "transit";
export type CongestionLevel = "livre" | "moderado" | "intenso";

export function congestionLevel(delayRatio: number): CongestionLevel {
  if (delayRatio >= 1.45) return "intenso";
  if (delayRatio >= 1.2) return "moderado";
  return "livre";
}
