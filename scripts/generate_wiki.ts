// Generates deterministic docs/wiki/ pages from product.lock and dist/stats.json.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

function buildWiki(root: string): Record<string, string> {
  const stats = JSON.parse(readFileSync(join(root, "dist", "stats.json"), "utf8")) as {
    edition: string;
    total: number;
    by_region: Record<string, number>;
    tracks: string[];
  };
  const lock = JSON.parse(readFileSync(join(root, "product.lock"), "utf8")) as {
    upstream: string;
    commit: string;
  };
  const regionRows = Object.entries(stats.by_region).map(([r, n]) => `| \`${r}\` | ${n} |`).join("\n") || "| (none yet) | 0 |";

  const home = `# Colorado Angel Investor Leaderboard

Leaderbeard is a Hero Agent run by Colorado Startups. It is read-only, powered by AI, can make mistakes, and answers only from Colorado Startups leaderboard data.

| Field | Value |
| --- | --- |
| Scope | Individual angel investors writing personal checks into Colorado-headquartered companies |
| Companion Board | [Investment Firms Leaderboard](https://github.com/Colorado-Startups/investor-leaderboard/wiki) |
| Canonical MCP | \`https://coloradostartups.org/mcp/leaderbeard\` |
| Engine Pin | \`${lock.upstream}@${lock.commit.slice(0, 7)}\` |
| Directory Edition | \`${stats.edition}\` (${stats.total} verified angels) |

## Angels by Region

| Region | Listed Angels |
| --- | ---: |
${regionRows}

## Dual-Pillar Tracks

1. **Past-Year Verified Personal Capital Invested ($)**: March private D1 intake, verified Colorado-only deployments, April banded release, 90-day raw purge.
2. **World Impact Karma (7 Criteria)**: Bayesian \`C = 3.0\`, \`m = 10\`, 24-month half-life decay, \`N >= 5\` public quorum, \`top-public\` 5-tier rubric.
`;

  const sidebar = `- [Home](Home)
- [Colorado Startups Leaderboards](https://coloradostartups.org/leaderboards/)
- [Angel Investors Hub](https://coloradostartups.org/angel-investors/)
- [Investment Firms Wiki](https://github.com/Colorado-Startups/investor-leaderboard/wiki)
- [Leaderbeard Engine](https://github.com/Colorado-Startups/leaderbeard/wiki)
- [Project Board #64](https://github.com/orgs/Colorado-Startups/projects/64)
`;

  return {
    "docs/wiki/Home.md": home,
    "docs/wiki/_Sidebar.md": sidebar,
  };
}

function main(argv: string[]) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const pages = buildWiki(root);
  if (argv.includes("--check")) {
    for (const [rel, expected] of Object.entries(pages)) {
      const full = join(root, rel);
      if (!existsSync(full) || readFileSync(full, "utf8") !== expected) {
        throw new Error(`Stale wiki file: ${rel}. Run node scripts/generate_wiki.ts`);
      }
    }
    console.log("generate_wiki.ts --check passed.");
    return;
  }
  for (const [rel, content] of Object.entries(pages)) {
    const full = join(root, rel);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content, "utf8");
  }
  console.log("Generated docs/wiki/ pages.");
}

main(process.argv.slice(2));
