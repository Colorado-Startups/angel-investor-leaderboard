// Reference Worker template serving static open-data bundles and offline MCP core.
// The single canonical live host is https://coloradostartups.org/angel-investors/ and /mcp/leaderbeard.
import angelsBundle from "../../dist/angels.json" with { type: "json" };
import karmaSeed from "../../dist/impact-karma.json" with { type: "json" };
import statsBundle from "../../dist/stats.json" with { type: "json" };
import { createAngelMcpCore } from "../../mcp/core.ts";

export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/angels.json") return Response.json(angelsBundle);
    if (url.pathname === "/stats.json") return Response.json(statsBundle);
    if (url.pathname === "/impact-karma.json") return Response.json(karmaSeed);
    if (url.pathname === "/mcp" || url.pathname === "/mcp/leaderbeard") {
      if (request.method !== "POST") return new Response("Method Not Allowed", { status: 405 });
      let msg: { id?: unknown; method?: string; params?: Record<string, unknown> };
      try {
        msg = (await request.json()) as { id?: unknown; method?: string; params?: Record<string, unknown> };
      } catch (err) {
        return Response.json(
          { jsonrpc: "2.0", id: null, error: { code: -32700, message: `Parse error: ${String(err)}` } },
          { status: 400 },
        );
      }
      return Response.json(createAngelMcpCore(angelsBundle, karmaSeed).handle(msg));
    }
    return Response.json({
      name: "Colorado Angel Investor Leaderboard",
      canonical_site: "https://coloradostartups.org/angel-investors/",
      canonical_mcp: "https://coloradostartups.org/mcp/leaderbeard",
      companion_firms: "https://coloradostartups.org/investors/",
    });
  },
};
