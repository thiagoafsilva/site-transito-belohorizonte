import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { config } from "./config.js";
import { runCollection } from "./collector.js";
import { readCorridor } from "./corridorRead.js";
import { canCallGoogle, queryHistory, queryPeaks } from "./store.js";
import type { Direction, Mode } from "./config.js";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  // Vercel / reverse proxies set X-Forwarded-For
  app.set("trust proxy", 1);
  app.use(helmet());
  app.use(
    cors({
      origin: (origin, cb) => {
        const allowed = config.corsOrigin.split(",").map((s) => s.trim());
        if (!origin || allowed.includes(origin) || allowed.includes("*")) {
          cb(null, true);
          return;
        }
        // allow vercel preview subdomains of same project pattern
        if (/\.vercel\.app$/.test(origin) && config.nodeEnv === "production") {
          cb(null, true);
          return;
        }
        cb(new Error("Not allowed by CORS"));
      },
    }),
  );
  app.use(express.json({ limit: "16kb" }));

  const limiter = rateLimit({
    windowMs: config.rateLimitWindowMs,
    max: config.rateLimitMax,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many requests" },
  });
  app.use("/api/", limiter);

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.get("/api/corridor", async (_req, res) => {
    let data = readCorridor();
    // Lazy collect when empty/stale (Hobby cron = 1×/dia). Mock = $0; Google só sob teto diário.
    const mayCollect = config.useMockTraffic || canCallGoogle();
    if ((!data || data.stale) && mayCollect) {
      try {
        data = await runCollection();
      } catch {
        /* keep previous */
      }
    }
    if (!data) {
      res.status(503).json({ error: "Dados indisponíveis" });
      return;
    }
    res.json(data);
  });

  app.get("/api/history", (req, res) => {
    const now = Date.now();
    const maxRangeMs = 90 * 24 * 60 * 60 * 1000;
    let from = req.query.from
      ? new Date(String(req.query.from))
      : new Date(now - 7 * 24 * 60 * 60 * 1000);
    let to = req.query.to ? new Date(String(req.query.to)) : new Date(now);

    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
      res.status(400).json({ error: "Parâmetros inválidos" });
      return;
    }
    if (to.getTime() - from.getTime() > maxRangeMs) {
      from = new Date(to.getTime() - maxRangeMs);
    }

    const direction = req.query.direction as Direction | undefined;
    const mode = req.query.mode as Mode | undefined;
    const rows = queryHistory({ from, to, direction, mode });
    res.json({
      from: from.toISOString(),
      to: to.toISOString(),
      items: rows.map((r) => ({
        recorded_at: r.recorded_at,
        direction: r.direction,
        mode: r.mode,
        duration_sec: r.duration_sec,
        delay_ratio: r.delay_ratio,
        congestion: r.congestion,
      })),
    });
  });

  app.get("/api/peaks", (req, res) => {
    let days = Number(req.query.days ?? 14);
    if (!Number.isFinite(days)) days = 14;
    days = Math.min(31, Math.max(1, Math.floor(days)));
    res.json({ days, peaks: queryPeaks(days) });
  });

  // Internal collect (POST local / GET Vercel Cron). Free-tier safe: mock by default.
  async function handleCollect(
    req: express.Request,
    res: express.Response,
  ) {
    const secret = process.env.COLLECT_SECRET;
    const cronAuth = req.header("authorization");
    const vercelCron = Boolean(req.header("x-vercel-cron"));
    const okSecret =
      (secret && req.header("x-collect-secret") === secret) ||
      (secret && cronAuth === `Bearer ${secret}`);
    const okDev = !secret && config.nodeEnv !== "production";
    if (!(okSecret || okDev || vercelCron)) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    try {
      const payload = await runCollection();
      res.json({
        ok: true,
        updated_at: payload.updated_at,
        source: payload.source,
      });
    } catch {
      res.status(500).json({ error: "Coleta falhou" });
    }
  }

  app.post("/api/internal/collect", (req, res) => void handleCollect(req, res));
  app.get("/api/internal/collect", (req, res) => void handleCollect(req, res));

  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction,
    ) => {
      if (err instanceof Error && err.message === "Not allowed by CORS") {
        res.status(403).json({ error: "Forbidden" });
        return;
      }
      res.status(500).json({ error: "Erro interno" });
    },
  );

  return app;
}
