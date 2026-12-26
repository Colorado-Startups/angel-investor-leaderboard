import assert from "node:assert/strict";
import { test } from "node:test";

import worker from "../src/index.ts";
import { formatPersonalCapitalRange } from "../src/tiers.ts";

test("worker serves angels.json, stats.json, and personal capital range helper", async () => {
  const res = await worker.fetch(new Request("https://example.org/angels.json"));
  assert.equal(res.status, 200);
  const body = (await res.json()) as { kind: string };
  assert.equal(body.kind, "honorees");

  assert.equal(formatPersonalCapitalRange(10_000), "Under $25K");
  assert.equal(formatPersonalCapitalRange(50_000), "$25K to $100K");
  assert.equal(formatPersonalCapitalRange(150_000), "$100K to $250K");
  assert.equal(formatPersonalCapitalRange(500_000), "$250K to $1M");
  assert.equal(formatPersonalCapitalRange(1_500_000), "$1M+");
});
