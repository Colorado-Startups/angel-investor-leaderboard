# Colorado Angel Investor Leaderboard

```mermaid
flowchart LR
  S[First-party HTTPS sources] --> D[2026 Angel directory: A to Z]
  D --> L[Leaderbeard: Hero Agent MCP]
  L --> F[Founder discovery]
  M[Private March D1 submissions] --> P[Paul verifies Colorado-only checks]
  P --> A[Early April banded edition]
  R[Verified community ratings] --> B[Bayesian World Impact Karma]
```

**Leaderbeard is a Hero Agent run by Colorado Startups. It is read-only, powered by AI, can make mistakes, and answers only from Colorado Startups leaderboard data.**

| Track | Measure | Publication rule |
| --- | --- | --- |
| Past-Year Verified Personal Capital Invested (`$`) | Verified past-year USD personally invested into Colorado-headquartered companies. Out-of-state checks are excluded. | March private D1 form, Paul verifies, early April banded ranges (`Under $25K`, `$25K to $100K`, `$100K to $250K`, `$250K to $1M`, `$1M+`). Raw figures purge 90 days post-publish (`180` days unclaimed sweep). |
| World Impact Karma | Seven founder criteria rated 1 to 5. | Verified Colorado Startups account required plus Turnstile. Bayesian `C = 3.0`, `m = 10`, `24`-month half-life decay, `N >= 5` public quorum, `top-public` 5-tier rubric (`Peak Backer` to `Greedy Goblin`). Anchor: `#rate-karma` (`karma-angel-investors` / `karma_angel_investors`). |

## Scope Split: Angel Investors vs. Investment Firms

| Board | Focus | Canonical URL | MCP |
| --- | --- | --- | --- |
| **Angel Investors** *(this repo)* | Individuals writing personal checks | `https://coloradostartups.org/angel-investors/` | `https://coloradostartups.org/mcp/leaderbeard` |
| **Investment Firms** | VCs, micro-VCs, angel groups, family offices | `https://coloradostartups.org/investors/` | `https://coloradostartups.org/mcp/leaderbeard` |

## Links

| Resource | URL |
| --- | --- |
| Project Board #64 | https://github.com/orgs/Colorado-Startups/projects/64 |
| Issues (bugs, dead URLs, quick fixes) | https://github.com/Colorado-Startups/angel-investor-leaderboard/issues |
| Visual Wiki | https://github.com/Colorado-Startups/angel-investor-leaderboard/wiki |
| Engine Pin | `product.lock` -> `Colorado-Startups/leaderbeard` |

## Checks

```sh
npx tsc --noEmit
node tools/checks.ts --self-test
node tools/checks.ts
node scripts/validate_and_build.ts --self-test
node scripts/validate_and_build.ts --check
node scripts/generate_wiki.ts --check
node --test scripts/test_angels.ts mcp/test-stdio.ts worker/test/worker.test.ts
```

License: Apache-2.0 (code), CC BY 4.0 (writing and data). Zero personal emails, phone numbers, home addresses, raw deal sheets, or banned aggregator URLs belong in this repository.
