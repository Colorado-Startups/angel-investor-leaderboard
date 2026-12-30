// Validates data/angels/*.yaml and data/editions/2026-directory.yaml,
// builds deterministic dist/angels.json, dist/stats.json, and dist/impact-karma.json.
// Zero third-party deps (Node 24+ native TypeScript).
//
// Individual angel rules:
//   - Deduplicate website by normalized host + pathname (shared firm/Substack hosts allowed if paths differ)
//   - Allow multiple verified first-party HTTPS source hosts (including sec.gov)
//   - Block banned third-party aggregators (Crunchbase, PitchBook, LinkedIn, Wikipedia, etc.)
//   - Single-sentence description ending in a period, zero digits/dashes, max 200 chars

import assert from "node:assert/strict";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const STAGES = ["pre-seed", "seed", "series-a", "series-b", "growth-late"] as const;
export const CHECK_SIZES = [
  "under-10k",
  "10k-25k",
  "25k-50k",
  "50k-100k",
  "100k-250k",
  "over-250k",
] as const;
export const REGIONS = [
  "photon-mountain",
  "fluxon-ridge",
  "plasma-prairie",
  "neuron-basin",
  "graviton-upland",
  "therma-mesa",
  "zeolite-plateau",
  "elsewhere",
] as const;

export const BANNED_HOSTS = [
  "crunchbase.com",
  "pitchbook.com",
  "cbinsights.com",
  "tracxn.com",
  "zoominfo.com",
  "owler.com",
  "apollo.io",
  "rocketreach.co",
  "linkedin.com",
  "wikipedia.org",
] as const;

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DIGITS_OR_DASHES = /[0-9\-\u2013\u2014]/;

export interface AngelRecord {
  id: string;
  name: string;
  website: string;
  hq_city: string;
  region: (typeof REGIONS)[number];
  stages: string[];
  check_size?: (typeof CHECK_SIZES)[number];
  sectors: string[];
  role_headline?: string;
  firm_affiliation?: string;
  linkedin?: string;
  colorado_portfolio?: string[];
  description: string;
  sources: string[];
}

export interface DirectoryEdition {
  id: string;
  title: string;
  kind: "honorees" | "verified";
  published: string;
  entries: Array<{ angel: string; name?: string; group?: string; rank?: number }>;
}

function unquote(raw: string): string {
  const s = raw.trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    return s.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, "\\");
  }
  return s;
}

export function parseSimpleYaml(text: string): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  let currentKey: string | null = null;
  let listItems: string[] = [];

  const flushList = () => {
    if (currentKey !== null) {
      out[currentKey] = listItems;
      currentKey = null;
      listItems = [];
    }
  };

  for (const rawLine of text.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    if (rawLine.startsWith("  - ") || rawLine.startsWith("- ")) {
      if (currentKey === null) throw new Error(`Unexpected list item: ${rawLine}`);
      listItems.push(unquote(trimmed.slice(2)));
      continue;
    }
    flushList();
    const colonIdx = rawLine.indexOf(":");
    if (colonIdx === -1) throw new Error(`Invalid YAML line: ${rawLine}`);
    const key = rawLine.slice(0, colonIdx).trim();
    const value = rawLine.slice(colonIdx + 1).trim();
    if (value === "") {
      currentKey = key;
      listItems = [];
    } else {
      out[key] = unquote(value);
    }
  }
  flushList();
  return out;
}

export function parseEditionYaml(text: string): DirectoryEdition {
  const edition: Partial<DirectoryEdition> = { entries: [] };
  let inEntries = false;
  let cur: { angel?: string; name?: string; group?: string; rank?: number } | null = null;
  for (const rawLine of text.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    if (trimmed === "entries:") {
      inEntries = true;
      continue;
    }
    if (!inEntries) {
      const idx = rawLine.indexOf(":");
      if (idx === -1) continue;
      const k = rawLine.slice(0, idx).trim();
      const v = unquote(rawLine.slice(idx + 1).trim());
      if (k === "id") edition.id = v;
      else if (k === "title") edition.title = v;
      else if (k === "kind") edition.kind = v as "honorees" | "verified";
      else if (k === "published") edition.published = v;
      continue;
    }
    if (trimmed.startsWith("- ")) {
      if (cur && cur.angel) edition.entries!.push({ angel: cur.angel, ...(cur.name ? { name: cur.name } : {}), ...(cur.group ? { group: cur.group } : {}), ...(cur.rank !== undefined ? { rank: cur.rank } : {}) });
      cur = {};
      const rest = trimmed.slice(2);
      const idx = rest.indexOf(":");
      if (idx !== -1) {
        const k = rest.slice(0, idx).trim();
        const v = unquote(rest.slice(idx + 1).trim());
        if (k === "angel") cur.angel = v;
        else if (k === "name") cur.name = v;
        else if (k === "group") cur.group = v;
        else if (k === "rank") cur.rank = Number(v);
      }
      continue;
    }
    if (cur) {
      const idx = trimmed.indexOf(":");
      if (idx !== -1) {
        const k = trimmed.slice(0, idx).trim();
        const v = unquote(trimmed.slice(idx + 1).trim());
        if (k === "angel") cur.angel = v;
        else if (k === "name") cur.name = v;
        else if (k === "group") cur.group = v;
        else if (k === "rank") cur.rank = Number(v);
      }
    }
  }
  if (cur && cur.angel) edition.entries!.push({ angel: cur.angel, ...(cur.name ? { name: cur.name } : {}), ...(cur.group ? { group: cur.group } : {}), ...(cur.rank !== undefined ? { rank: cur.rank } : {}) });
  if (!edition.id || !edition.title || !edition.kind || !edition.published) {
    throw new Error("Edition YAML missing required header fields (id, title, kind, published)");
  }
  return edition as DirectoryEdition;
}

export function normalizeHost(rawHost: string): string {
  return rawHost.toLowerCase().replace(/\.+$/, "").replace(/^www\./, "");
}

export function isBannedHost(host: string): boolean {
  const lower = normalizeHost(host);
  return BANNED_HOSTS.some((banned) => lower === banned || lower.endsWith(`.${banned}`));
}

export function validateHttpsUrl(raw: string, field: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error(`${field} is not a valid URL: ${raw}`);
  }
  if (parsed.protocol !== "https:") throw new Error(`${field} must use HTTPS: ${raw}`);
  if (isBannedHost(parsed.hostname)) throw new Error(`${field} uses banned aggregator host: ${parsed.hostname}`);
  return parsed;
}

export function validateLinkedinUrl(raw: string, field: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error(`${field} is not a valid URL: ${raw}`);
  }
  if (parsed.protocol !== "https:") throw new Error(`${field} must use HTTPS: ${raw}`);
  if (raw.includes("@")) throw new Error(`${field} must never contain email addresses`);
  const host = normalizeHost(parsed.hostname);
  if (host !== "linkedin.com" || !/^\/in\/[^/?#]+/.test(parsed.pathname)) {
    throw new Error(`${field} must be an https://www.linkedin.com/in/... profile URL: ${raw}`);
  }
  return parsed;
}

export function hostPathKey(parsed: URL): string {
  const host = normalizeHost(parsed.hostname);
  const path = parsed.pathname.replace(/\/+$/, "") || "/";
  return `${host}${path}`;
}

export function validateAngels(angels: readonly AngelRecord[], edition: DirectoryEdition): void {
  const seenIds = new Set<string>();
  const seenPersonPages = new Set<string>();

  for (const a of angels) {
    if (!SLUG_RE.test(a.id)) throw new Error(`Invalid angel id: ${a.id}`);
    if (seenIds.has(a.id)) throw new Error(`Duplicate angel id: ${a.id}`);
    seenIds.add(a.id);

    if (!a.name.trim()) throw new Error(`${a.id}.name is required`);
    if (a.name.includes("@") || a.description.includes("@")) throw new Error(`${a.id} must never contain email addresses`);

    const siteUrl = validateHttpsUrl(a.website, `${a.id}.website`);
    const personPageKey = `${a.name.trim().replace(/\s+/g, " ").toLowerCase()}|${hostPathKey(siteUrl)}`;
    if (seenPersonPages.has(personPageKey)) {
      throw new Error(`Duplicate person+website host+path across angels: ${personPageKey}`);
    }
    seenPersonPages.add(personPageKey);

    if (!a.hq_city.trim()) throw new Error(`${a.id}.hq_city is required`);
    if (!(REGIONS as readonly string[]).includes(a.region)) throw new Error(`${a.id}.region invalid: ${a.region}`);
    if (!Array.isArray(a.stages) || a.stages.length === 0) throw new Error(`${a.id}.stages must be non-empty`);
    for (const st of a.stages) {
      if (!(STAGES as readonly string[]).includes(st)) throw new Error(`${a.id}.stages invalid: ${st}`);
    }
    if (a.check_size !== undefined && !(CHECK_SIZES as readonly string[]).includes(a.check_size)) {
      throw new Error(`${a.id}.check_size invalid: ${a.check_size}`);
    }
    if (!Array.isArray(a.sectors) || a.sectors.length === 0) throw new Error(`${a.id}.sectors must be non-empty`);

    const desc = a.description.trim();
    if (!desc.endsWith(".")) throw new Error(`${a.id}.description must end with a period`);
    if (desc.length > 200) throw new Error(`${a.id}.description exceeds 200 characters`);
    if (DIGITS_OR_DASHES.test(desc)) throw new Error(`${a.id}.description must not contain digits or dashes: ${desc}`);
    const periods = (desc.match(/\./g) ?? []).length;
    if (periods !== 1) throw new Error(`${a.id}.description must be a single sentence: ${desc}`);

    if (!Array.isArray(a.sources) || a.sources.length === 0) throw new Error(`${a.id}.sources must be non-empty`);
    for (const src of a.sources) {
      validateHttpsUrl(src, `${a.id}.sources`);
    }
    if (a.linkedin !== undefined) {
      validateLinkedinUrl(a.linkedin, `${a.id}.linkedin`);
    }
  }

  if (edition.kind === "honorees" && edition.entries.some((e) => e.rank !== undefined)) {
    throw new Error("Honoree editions must stay unranked");
  }
  const seenEditionIds = new Set<string>();
  for (const entry of edition.entries) {
    if (!seenIds.has(entry.angel)) throw new Error(`Edition references unknown angel: ${entry.angel}`);
    if (seenEditionIds.has(entry.angel)) throw new Error(`Duplicate angel in edition: ${entry.angel}`);
    seenEditionIds.add(entry.angel);
  }
  if (edition.entries.length !== angels.length) {
    throw new Error(`Edition count (${edition.entries.length}) must match angel files (${angels.length})`);
  }
}

export function loadRepoData(root: string): { angels: AngelRecord[]; edition: DirectoryEdition; karmaSeed: unknown } {
  const angelsDir = join(root, "data", "angels");
  const files = existsSync(angelsDir)
    ? readdirSync(angelsDir).filter((f) => f.endsWith(".yaml") || f.endsWith(".yml")).sort()
    : [];

  const angels: AngelRecord[] = files.map((file) => {
    const raw = readFileSync(join(angelsDir, file), "utf8");
    const parsed = parseSimpleYaml(raw);
    const id = String(parsed.id ?? "");
    const base = file.replace(/\.ya?ml$/, "");
    if (id !== base) throw new Error(`Filename mismatch: ${file} has id ${id}`);
    return {
      id,
      name: String(parsed.name ?? ""),
      website: String(parsed.website ?? ""),
      hq_city: String(parsed.hq_city ?? ""),
      region: String(parsed.region ?? "elsewhere") as AngelRecord["region"],
      stages: Array.isArray(parsed.stages) ? parsed.stages : [],
      ...(typeof parsed.check_size === "string" ? { check_size: parsed.check_size as AngelRecord["check_size"] } : {}),
      sectors: Array.isArray(parsed.sectors) ? parsed.sectors : [],
      ...(typeof parsed.role_headline === "string" ? { role_headline: parsed.role_headline } : {}),
      ...(typeof parsed.firm_affiliation === "string" ? { firm_affiliation: parsed.firm_affiliation } : {}),
      ...(typeof parsed.linkedin === "string" ? { linkedin: parsed.linkedin } : {}),
      ...(Array.isArray(parsed.colorado_portfolio) ? { colorado_portfolio: parsed.colorado_portfolio } : {}),
      description: String(parsed.description ?? ""),
      sources: Array.isArray(parsed.sources) ? parsed.sources : [],
    };
  });

  angels.sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }) || a.id.localeCompare(b.id, "en"));
  const editionPath = join(root, "data", "editions", "2026-directory.yaml");
  const edition = existsSync(editionPath)
    ? parseEditionYaml(readFileSync(editionPath, "utf8"))
    : { id: "2026-directory", title: "2026 Colorado Angel Investor Directory", kind: "honorees" as const, published: "2026-12-25", entries: [] };

  const karmaPath = join(root, "data", "impact-karma", "2026-seed.json");
  const karmaSeed = existsSync(karmaPath)
    ? JSON.parse(readFileSync(karmaPath, "utf8"))
    : { edition: "2026-directory", status: "collecting", min_ratings: 5, visibility_mode: "top-public", entries: [] };

  return { angels, edition, karmaSeed };
}

function buildOutputs(angels: AngelRecord[], edition: DirectoryEdition, karmaSeed: unknown) {
  const byRegion: Record<string, number> = {};
  const byStage: Record<string, number> = {};
  for (const a of angels) {
    byRegion[a.region] = (byRegion[a.region] ?? 0) + 1;
    for (const s of a.stages) byStage[s] = (byStage[s] ?? 0) + 1;
  }
  const angelsBundle = {
    edition: edition.id,
    title: edition.title,
    kind: edition.kind,
    published: edition.published,
    total: angels.length,
    angels,
  };
  const statsBundle = {
    edition: edition.id,
    kind: edition.kind,
    total: angels.length,
    by_region: Object.fromEntries(Object.entries(byRegion).sort(([a], [b]) => a.localeCompare(b))),
    by_stage: Object.fromEntries(Object.entries(byStage).sort(([a], [b]) => a.localeCompare(b))),
    tracks: ["personal-capital-deployed", "impact-karma"],
    impact_karma_status: "collecting",
  };
  return {
    "dist/angels.json": `${JSON.stringify(angelsBundle, null, 2)}\n`,
    "dist/stats.json": `${JSON.stringify(statsBundle, null, 2)}\n`,
    "dist/impact-karma.json": `${JSON.stringify(karmaSeed, null, 2)}\n`,
  };
}

export function runSelfTest(): void {
  const a1: AngelRecord = {
    id: "alex-example",
    name: "Alex Example",
    website: "https://example.org/team/alex",
    hq_city: "Boulder",
    region: "photon-mountain",
    stages: ["pre-seed", "seed"],
    check_size: "25k-50k",
    sectors: ["Software"],
    linkedin: "https://www.linkedin.com/in/alex-example/",
    description: "Colorado founder investing personally in early software teams.",
    sources: ["https://example.org/team/alex", "https://www.sec.gov/Archives/edgar/data/1/test.xml"],
  };
  const a2: AngelRecord = {
    ...a1,
    id: "jordan-example",
    name: "Jordan Example",
    website: "https://example.org/team/jordan",
  };
  const ed: DirectoryEdition = {
    id: "2026-directory",
    title: "2026 Test",
    kind: "honorees",
    published: "2026-12-25",
    entries: [{ angel: "alex-example" }, { angel: "jordan-example" }],
  };
  validateAngels([a1, a2], ed);

  assert.throws(
    () => validateAngels([a1, { ...a1, id: "alex-dup", website: "https://www.example.org/team/alex/" }], { ...ed, entries: [{ angel: "alex-example" }, { angel: "alex-dup" }] }),
    /Duplicate person\+website host\+path/,
  );
  assert.throws(
    () => validateAngels([{ ...a1, sources: ["https://www.linkedin.com/in/alex"] }], { ...ed, entries: [{ angel: "alex-example" }] }),
    /banned aggregator/,
  );
  assert.throws(
    () => validateAngels([{ ...a1, description: "Invests 25k in software." }], { ...ed, entries: [{ angel: "alex-example" }] }),
    /digits or dashes/,
  );
  assert.throws(
    () => validateAngels([a1], { ...ed, entries: [{ angel: "alex-example", rank: 1 }] }),
    /unranked/,
  );
  assert.throws(
    () => validateAngels([{ ...a1, linkedin: "https://www.linkedin.com/company/example" }], { ...ed, entries: [{ angel: "alex-example" }] }),
    /linkedin\.com\/in/,
  );
  assert.throws(
    () => validateAngels([{ ...a1, linkedin: "https://example.org/in/alex-example" }], { ...ed, entries: [{ angel: "alex-example" }] }),
    /linkedin\.com\/in/,
  );
  console.log("validate_and_build.ts --self-test passed (7 assertions).");
}

function main(argv: string[]): void {
  const args = new Set(argv);
  if (args.has("--self-test")) {
    runSelfTest();
    return;
  }
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const { angels, edition, karmaSeed } = loadRepoData(root);
  validateAngels(angels, edition);
  const outputs = buildOutputs(angels, edition, karmaSeed);

  if (args.has("--check")) {
    for (const [rel, expected] of Object.entries(outputs)) {
      const full = join(root, rel);
      if (!existsSync(full)) throw new Error(`Missing built file: ${rel}`);
      const actual = readFileSync(full, "utf8");
      if (actual !== expected) throw new Error(`Stale built file: ${rel}. Run node scripts/validate_and_build.ts`);
    }
    console.log(`validate_and_build.ts --check passed (${angels.length} angels).`);
    return;
  }

  for (const [rel, content] of Object.entries(outputs)) {
    const full = join(root, rel);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content, "utf8");
  }
  console.log(`Built dist/ outputs for ${angels.length} angels.`);
}

const isEntrypoint = typeof process.argv[1] === "string" && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntrypoint) main(process.argv.slice(2));
