// Offline read-only MCP core for Colorado Angel Investor Leaderboard (served under Leaderbeard).
import type { AngelRecord } from "../scripts/validate_and_build.ts";

export const SUPPORTED_PROTOCOL_VERSIONS = ["2026-07-28", "2025-06-18"] as const;
export const SERVER_INFO = {
  name: "leaderbeard-angels",
  title: "Colorado Angel Investors (Leaderbeard)",
  version: "1.0.0",
} as const;
export const DISCLOSURE =
  "Leaderbeard is a Hero Agent run by Colorado Startups. It is read-only, powered by AI, can make mistakes, and answers only from Colorado Angel Investor Leaderboard data.";

export interface AngelBundle {
  edition: string;
  title: string;
  kind: string;
  published: string;
  total: number;
  angels: ReadonlyArray<Omit<AngelRecord, "region" | "check_size"> & { region: string; check_size?: string }>;
}

export interface KarmaSeed {
  edition: string;
  status: string;
  min_ratings: number;
  visibility_mode: string;
  entries: readonly unknown[];
}

const TOOLS = [
  {
    name: "search_angels",
    description: "Search Colorado individual angel investors by words, stage, check size, sector, or region.",
    inputSchema: {
      type: "object",
      properties: {
        words: { type: "string" },
        stage: { type: "string" },
        check_size: { type: "string" },
        sector: { type: "string" },
        region: { type: "string" },
      },
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "angel_profile",
    description: "Get one Colorado individual angel investor public record by id.",
    inputSchema: { type: "object", required: ["id"], properties: { id: { type: "string" } } },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "top_angels",
    description: "Current honest status of Past-Year Verified Personal Capital Invested ($) edition.",
    inputSchema: { type: "object", properties: {} },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "angel_impact_karma",
    description: "Status and qualified aggregates for Angel Investor World Impact Karma.",
    inputSchema: { type: "object", properties: {} },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
] as const;

export function createAngelMcpCore(bundle: AngelBundle, karma: KarmaSeed) {
  return {
    handle(msg: { id?: unknown; method?: string; params?: Record<string, unknown> }) {
      const id = msg.id ?? null;
      if (msg.method === "initialize" || msg.method === "server/discover") {
        const requested = String(msg.params?.protocolVersion ?? "");
        const protocolVersion =
          msg.method === "initialize" && (SUPPORTED_PROTOCOL_VERSIONS as readonly string[]).includes(requested)
            ? requested
            : SUPPORTED_PROTOCOL_VERSIONS[0];
        return {
          jsonrpc: "2.0",
          id,
          result: {
            protocolVersion,
            serverInfo: SERVER_INFO,
            capabilities: { tools: {} },
            instructions: DISCLOSURE,
          },
        };
      }
      if (msg.method === "tools/list") {
        return { jsonrpc: "2.0", id, result: { tools: TOOLS } };
      }
      if (msg.method === "tools/call") {
        const name = String(msg.params?.name ?? "");
        const args = (msg.params?.arguments ?? {}) as Record<string, unknown>;
        const jsonContent = (data: unknown, isError = false) => ({
          jsonrpc: "2.0",
          id,
          result: { content: [{ type: "text", text: JSON.stringify(data) }], ...(isError ? { isError: true } : {}) },
        });
        if (name === "search_angels") {
          const words = String(args.words ?? "").trim().toLowerCase();
          const rows = bundle.angels.filter((a) => {
            if (args.region && a.region !== args.region) return false;
            if (args.stage && !a.stages.includes(String(args.stage))) return false;
            if (args.check_size && a.check_size !== args.check_size) return false;
            if (args.sector && !a.sectors.some((s) => s.toLowerCase().includes(String(args.sector).toLowerCase()))) return false;
            if (!words) return true;
            return `${a.name} ${a.hq_city} ${a.description} ${a.sectors.join(" ")}`.toLowerCase().includes(words);
          });
          return jsonContent(rows.slice(0, 25));
        }
        if (name === "angel_profile") {
          const angel = bundle.angels.find((a) => a.id === args.id);
          return angel ? jsonContent(angel) : jsonContent({ error: `No angel with id ${String(args.id)}` }, true);
        }
        if (name === "top_angels") {
          return jsonContent({
            status: "not_published",
            canonical_mcp: "https://coloradostartups.org/mcp/leaderbeard",
            directory_url: "https://coloradostartups.org/angel-investors/",
            notice: "Verified personal capital deployed ranks publish in April after March private D1 verification.",
          });
        }
        if (name === "angel_impact_karma") {
          return jsonContent({
            ...karma,
            canonical_mcp: "https://coloradostartups.org/mcp/leaderbeard",
            rate_url: "https://coloradostartups.org/angel-investors/rate/#rate-karma",
          });
        }
        return jsonContent({ error: `Unknown tool: ${name}` }, true);
      }
      return { jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${String(msg.method)}` } };
    },
  };
}
