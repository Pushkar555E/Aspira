import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseText, preview } from "./src/imports.ts";
import { archive, parseBackup, defaults } from "./src/storage.ts";
import { base, change } from "./src/plan.ts";
const read = (p) => readFileSync(p, "utf8").replaceAll("\r", "").trim();
const pkg = JSON.parse(read("package.json")),
  lock = JSON.parse(read("package-lock.json"));
assert.equal(pkg.version, lock.packages[""].version);
assert.equal(pkg.license, "MIT");
assert.equal(lock.packages[""].license, pkg.license);
assert(read("LICENSE").includes("Aspira contributors"));
const notices = read("THIRD-PARTY.txt");
for (const name of [
  "react",
  "react-dom",
  "scheduler",
  "lucide-react",
  "pdfjs-dist",
  "tesseract.js-core",
]) {
  const body = read("node_modules/" + name + "/LICENSE");
  assert(
    notices.includes(name) && notices.includes(body),
    "Review notices for " + name,
  );
}
const rows = parseText("csv", read("samples/tasks.csv"));
const batch = await preview(rows, []);
assert.deepEqual(
  [
    batch.items.length,
    batch.invalid,
    batch.duplicates,
    batch.items.filter((i) => i.overlap).length,
  ],
  [4, 0, 1, 2],
);
const initial = { rev: 0, tasks: [], settings: base };
const selected = batch.items.filter((i) => !i.overlap).map((i) => i.task);
const saved = change(initial, 0, selected);
const restored = parseBackup(JSON.stringify(archive(defaults[1], saved))).plan;
assert.deepEqual(restored, saved);
assert.equal((await preview(rows, restored.tasks)).duplicates, 3);
assert.deepEqual(change(restored, restored.rev, restored.previous).tasks, []);
console.log(
  "License notices, sample preview, restore, duplicate detection and undo passed",
);
