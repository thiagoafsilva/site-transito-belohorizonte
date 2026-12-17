import http from "node:http";
import { createApp } from "../src/app.js";
import { runCollection } from "../src/collector.js";
import { config } from "../src/config.js";

async function main() {
  console.log(
    `mock=${config.useMockTraffic} keyConfigured=${Boolean(config.googleMapsApiKey)}`,
  );
  await runCollection();
  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(8799, () => resolve());
  });

  const paths = [
    "/api/health",
    "/api/corridor",
    "/api/peaks?days=7",
    "/api/history",
  ];
  for (const p of paths) {
    const res = await fetch(`http://127.0.0.1:8799${p}`);
    const text = await res.text();
    const leaked =
      /AIza[0-9A-Za-z_-]{10,}/.test(text) || /GOOGLE_MAPS_API_KEY/.test(text);
    console.log(`${p} status=${res.status} leak=${leaked}`);
  }
  server.close();
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : "error");
  process.exit(1);
});
