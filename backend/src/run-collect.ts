import { runCollection } from "./collector.js";

const payload = await runCollection();
console.log(
  JSON.stringify({
    ok: true,
    updated_at: payload.updated_at,
    source: payload.source,
  }),
);
