import { createApp } from "../src/app.js";
import { runCollection } from "../src/collector.js";
import { readCorridor } from "../src/corridorRead.js";

const app = createApp();

app.get("/", async (_req, res) => {
  if (!readCorridor()) {
    try {
      await runCollection();
    } catch {
      /* ignore */
    }
  }
  res.status(200).json({ service: "transito-pampulha-api", ok: true });
});

export default app;
