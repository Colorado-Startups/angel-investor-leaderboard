import assert from "node:assert/strict";
import { dirname, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { loadRepoData, validateAngels } from "./validate_and_build.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

test("angel-investor-leaderboard data passes schema, host+path, privacy, and edition checks", () => {
  const { angels, edition } = loadRepoData(root);
  validateAngels(angels, edition);
  assert.equal(edition.kind, "honorees");
});
