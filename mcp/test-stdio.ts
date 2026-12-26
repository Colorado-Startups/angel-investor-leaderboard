import assert from "node:assert/strict";
import { test } from "node:test";

import angelsBundle from "../dist/angels.json" with { type: "json" };
import karmaSeed from "../dist/impact-karma.json" with { type: "json" };
import { createAngelMcpCore, DISCLOSURE } from "./core.ts";

test("MCP core supports dual-spec handshake and read-only tools", () => {
  const core = createAngelMcpCore(angelsBundle, karmaSeed);
  for (const method of ["server/discover", "initialize"]) {
    const res = core.handle({ id: 1, method }) as { result: { instructions: string } };
    assert.equal(res.result.instructions, DISCLOSURE);
  }
  const list = core.handle({ id: 2, method: "tools/list" }) as unknown as { result: { tools: Array<{ name: string }> } };
  assert.deepEqual(
    list.result.tools.map((t) => t.name),
    ["search_angels", "angel_profile", "top_angels", "angel_impact_karma"],
  );
});
