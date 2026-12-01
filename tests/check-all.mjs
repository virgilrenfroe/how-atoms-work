#!/usr/bin/env node
// Runs every known-answer test (tests/*.test.mjs, node:test). A failure exits 1 so the
// Docker/Railway build will not ship. Each test file names its cited sources and tolerances
// and imports the same data the page draws. Same as `npm test`.
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const r = spawnSync(process.execPath, ["--test", "tests/*.test.mjs"], { cwd: root, stdio: "inherit" });
if (r.status !== 0) { console.error("\nknown-answer tests failed — refusing to ship"); process.exit(1); }
console.log("\nall formula and data checks passed");
