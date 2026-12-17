import cron from "node-cron";
import { createApp } from "./app.js";
import { runCollection } from "./collector.js";
import { config } from "./config.js";
import { readCorridor } from "./corridorRead.js";

const app = createApp();

async function bootstrap() {
  if (!readCorridor()) {
    await runCollection();
  }

  if (cron.validate(config.collectorCron)) {
    cron.schedule(config.collectorCron, () => {
      void runCollection().catch((err) => {
        console.error("[collector] scheduled run failed", {
          status: err instanceof Error ? err.message : "error",
        });
      });
    });
  }

  app.listen(config.port, () => {
    console.log(
      `[transito-pampulha] api on :${config.port} mock=${config.useMockTraffic}`,
    );
  });
}

void bootstrap();
