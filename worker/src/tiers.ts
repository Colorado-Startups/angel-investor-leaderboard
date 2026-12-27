export const RATING_MIN = 1;
export const RATING_MAX = 5;
export const RATING_MIN_PUBLIC = 5;
export const BAYESIAN_SHRINKAGE_M = 10;
export const BAYESIAN_PRIOR_MEAN = 3.0;
export const DECAY_HALF_LIFE_MONTHS = 24;
export const RAW_PROOF_PURGE_DAYS = 90;

export const KARMA_TIERS = [
  { id: "peak-backer", label: "Angel Titan", mascot: "titan", min: 4.3, max: 5.0, tone: "positive", publicDefault: true },
  { id: "basecamp-ally", label: "First-Check Dwarf", mascot: "dwarf", min: 3.6, max: 4.29, tone: "positive", publicDefault: true },
  { id: "trail-partner", label: "Seed Gnome", mascot: "gnome", min: 2.8, max: 3.59, tone: "neutral", publicDefault: true },
  { id: "rocky-path", label: "Flaky Gremlin", mascot: "gremlin", min: 2.0, max: 2.79, tone: "caution", publicDefault: false },
  { id: "greedy-goblin", label: "Ghost Goblin", mascot: "goblin", min: 1.0, max: 1.99, tone: "caution", publicDefault: false },
] as const;

export function formatPersonalCapitalRange(amountUsd: number): string {
  if (!Number.isFinite(amountUsd) || amountUsd < 0) throw new Error("amountUsd must be nonnegative");
  if (amountUsd < 25_000) return "Under $25K";
  if (amountUsd < 100_000) return "$25K to $100K";
  if (amountUsd < 250_000) return "$100K to $250K";
  if (amountUsd < 1_000_000) return "$250K to $1M";
  return "$1M+";
}
