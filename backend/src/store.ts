import fs from "node:fs";
import path from "node:path";
import type { CongestionLevel, Direction, Mode } from "./config.js";
import { STORE_VERSION, config } from "./config.js";

export type Snapshot = {
  id: number;
  recorded_at: string;
  direction: Direction;
  mode: Mode;
  duration_sec: number;
  static_duration_sec: number;
  distance_m: number;
  delay_ratio: number;
  congestion: CongestionLevel;
  polyline?: string;
  meta_json?: string;
};

type StoreFile = {
  version: number;
  nextId: number;
  googleCallsToday: { date: string; count: number };
  snapshots: Snapshot[];
};

function emptyStore(): StoreFile {
  return {
    version: STORE_VERSION,
    nextId: 1,
    googleCallsToday: { date: utcDate(), count: 0 },
    snapshots: [],
  };
}

function utcDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function ensureDir(filePath: string) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
}

function readStore(): StoreFile {
  try {
    if (!fs.existsSync(config.databasePath)) return emptyStore();
    const raw = fs.readFileSync(config.databasePath, "utf8");
    const parsed = JSON.parse(raw) as Partial<StoreFile>;
    // Discard legacy history when schema/version changes
    if (parsed.version !== STORE_VERSION) {
      const wiped = emptyStore();
      writeStore(wiped);
      return wiped;
    }
    return { ...emptyStore(), ...parsed, version: STORE_VERSION };
  } catch {
    return emptyStore();
  }
}

export function resetStore(): StoreFile {
  const wiped = emptyStore();
  writeStore(wiped);
  return wiped;
}

function writeStore(store: StoreFile) {
  try {
    ensureDir(config.databasePath);
    fs.writeFileSync(config.databasePath, JSON.stringify(store), "utf8");
  } catch (err) {
    console.error("[store] write failed", {
      status: err instanceof Error ? err.message : "error",
    });
  }
}

export function insertSnapshots(
  rows: Omit<Snapshot, "id">[],
): Snapshot[] {
  const store = readStore();
  const inserted: Snapshot[] = [];
  for (const row of rows) {
    const snap: Snapshot = { ...row, id: store.nextId++ };
    store.snapshots.push(snap);
    inserted.push(snap);
  }
  // retention ~90 days
  const cutoff = Date.now() - 90 * 24 * 60 * 60 * 1000;
  store.snapshots = store.snapshots.filter(
    (s) => new Date(s.recorded_at).getTime() >= cutoff,
  );
  writeStore(store);
  return inserted;
}

export function latestByDirectionMode(): Snapshot[] {
  const store = readStore();
  const map = new Map<string, Snapshot>();
  for (const s of store.snapshots) {
    const key = `${s.direction}:${s.mode}`;
    const prev = map.get(key);
    if (!prev || prev.recorded_at < s.recorded_at) map.set(key, s);
  }
  return [...map.values()];
}

export function queryHistory(opts: {
  from: Date;
  to: Date;
  direction?: Direction;
  mode?: Mode;
}): Snapshot[] {
  const store = readStore();
  return store.snapshots
    .filter((s) => {
      const t = new Date(s.recorded_at).getTime();
      if (t < opts.from.getTime() || t > opts.to.getTime()) return false;
      if (opts.direction && s.direction !== opts.direction) return false;
      if (opts.mode && s.mode !== opts.mode) return false;
      return true;
    })
    .sort((a, b) => a.recorded_at.localeCompare(b.recorded_at));
}

export function queryPeaks(days: number): {
  day: string;
  direction: Direction;
  peak_at: string;
  duration_sec: number;
  delay_ratio: number;
  congestion: CongestionLevel;
}[] {
  const store = readStore();
  const drive = store.snapshots.filter((s) => s.mode === "drive");
  const byKey = new Map<string, Snapshot>();

  for (const s of drive) {
    const day = formatDaySaoPaulo(s.recorded_at);
    const key = `${day}:${s.direction}`;
    const prev = byKey.get(key);
    if (!prev || s.delay_ratio > prev.delay_ratio) byKey.set(key, s);
  }

  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  const cutoffDay = formatDaySaoPaulo(cutoff.toISOString());

  return [...byKey.entries()]
    .map(([key, s]) => {
      const day = key.split(":")[0]!;
      return {
        day,
        direction: s.direction,
        peak_at: s.recorded_at,
        duration_sec: s.duration_sec,
        delay_ratio: s.delay_ratio,
        congestion: s.congestion,
      };
    })
    .filter((p) => p.day >= cutoffDay)
    .sort((a, b) => b.day.localeCompare(a.day) || a.direction.localeCompare(b.direction));
}

function formatDaySaoPaulo(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

export function canCallGoogle(): boolean {
  const store = readStore();
  const today = utcDate();
  if (store.googleCallsToday.date !== today) {
    store.googleCallsToday = { date: today, count: 0 };
    writeStore(store);
  }
  return store.googleCallsToday.count < config.maxGoogleCallsPerDay;
}

export function recordGoogleCalls(n: number) {
  const store = readStore();
  const today = utcDate();
  if (store.googleCallsToday.date !== today) {
    store.googleCallsToday = { date: today, count: 0 };
  }
  store.googleCallsToday.count += n;
  writeStore(store);
}

export function googleCallStats() {
  const store = readStore();
  return store.googleCallsToday;
}
