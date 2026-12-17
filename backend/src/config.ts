import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

dotenv.config({ path: path.resolve(process.cwd(), ".env") });
dotenv.config({ path: path.resolve(process.cwd(), "../.env") });

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** Otacílio Negrão de Lima × Av. Braúnas (Pampulha) */
export const PAMPULHA = {
  lat: -19.87085,
  lng: -43.97542,
  label: "Otacílio × Braúnas",
};

/** Praça Sete de Setembro (Centro) */
export const CENTRO = {
  lat: -19.91905,
  lng: -43.93866,
  label: "Praça Sete",
};

export const config = {
  port: Number(process.env.PORT ?? 8787),
  nodeEnv: process.env.NODE_ENV ?? "development",
  corsOrigin: process.env.CORS_ORIGIN ?? "http://localhost:5173",
  // On Vercel the FS is read-only except /tmp — never use a local ./data path there.
  databasePath: process.env.VERCEL
    ? process.env.DATABASE_PATH?.startsWith("/tmp/")
      ? process.env.DATABASE_PATH
      : "/tmp/traffic.json"
    : (process.env.DATABASE_PATH ??
      path.join(__dirname, "..", "data", "traffic.json")),
  collectorCron: process.env.COLLECTOR_CRON ?? "0 * * * *",
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS ?? 60_000),
  rateLimitMax: Number(process.env.RATE_LIMIT_MAX ?? 60),
  googleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY?.trim() ?? "",
  /**
   * Default true (zero cost). Real Google only when USE_MOCK_TRAFFIC=false
   * AND GOOGLE_MAPS_API_KEY is set — still capped by MAX_GOOGLE_CALLS_PER_DAY.
   */
  useMockTraffic: !(
    process.env.USE_MOCK_TRAFFIC === "false" &&
    Boolean(process.env.GOOGLE_MAPS_API_KEY?.trim())
  ),
  maxGoogleCallsPerDay: Number(process.env.MAX_GOOGLE_CALLS_PER_DAY ?? 96),
  cacheTtlMs: 60 * 60 * 1000,
};

export type Direction = "pampulha_centro" | "centro_pampulha";
export type Mode = "drive" | "transit";
export type CongestionLevel = "livre" | "moderado" | "intenso";

export function congestionLevel(delayRatio: number): CongestionLevel {
  if (delayRatio >= 1.45) return "intenso";
  if (delayRatio >= 1.2) return "moderado";
  return "livre";
}
