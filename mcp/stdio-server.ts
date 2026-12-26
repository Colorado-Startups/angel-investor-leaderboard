// Offline stdio MCP server reading tracked dist/angels.json and dist/impact-karma.json.
import { createInterface } from "node:readline";

import angelsBundle from "../dist/angels.json" with { type: "json" };
import karmaSeed from "../dist/impact-karma.json" with { type: "json" };
import { createAngelMcpCore } from "./core.ts";

const core = createAngelMcpCore(angelsBundle, karmaSeed);
const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on("line", (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  try {
    const req = JSON.parse(trimmed) as { id?: unknown; method?: string; params?: Record<string, unknown> };
    process.stdout.write(`${JSON.stringify(core.handle(req))}\n`);
  } catch (err) {
    process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: String(err) } })}\n`);
  }
});
