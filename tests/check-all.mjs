#!/usr/bin/env node
// Runs every known-answer formula and data check. A failure exits 1 so the
// Docker/Railway build will not ship. Each lesson's check file names the
// cited source and the allowed tolerance, and it imports the same geometry
// the page draws.
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const scripts = [
  "check-bonds.mjs",
  "check-shape.mjs",
  "check-acids.mjs",
  "check-reactions.mjs",
  "check-molecules.mjs",
  "check-applied.mjs",
];

let failed = 0;
for (const script of scripts) {
  console.log(`\n======== ${script} ========`);
  const result = spawnSync(process.execPath, [join(here, script)], { stdio: "inherit" });
  if (result.status !== 0) {
    failed += 1;
    console.error(`${script} failed (exit ${result.status ?? "spawn error"})`);
  }
}

if (failed) {
  console.error(`\n${failed} check script(s) failed — refusing to ship`);
  process.exit(1);
}
console.log("\nall formula and data checks passed");
