// Package the committed source only. Local configuration and Git history stay out.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { basename } from "node:path";

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
if (
  git("rev-parse", "--show-prefix") ||
  git("status", "--porcelain", "--untracked-files=no")
)
  throw Error(
    "Run from a clean repository root after committing the tested build.",
  );
const { version } = JSON.parse(git("show", "HEAD:package.json"));
if (!/^\d+\.\d+\.\d+$/.test(version)) throw Error("Check the release version.");
const files = [
  "README.md",
  "CONTRIBUTING.md",
  "SECURITY.md",
  "LICENSE",
  "THIRD-PARTY.txt",
  "docs/HANDOFF.md",
  "docs/GUIDE.md",
  "docs/images/today.png",
  "docs/images/assistant.png",
  "docs/images/conflict.png",
  "docs/images/discover.png",
  "docs/RELEASE-REVIEW.md",
  "samples/tasks.csv",
  ".gitattributes",
  ".gitignore",
  ".vercelignore",
  "package.json",
  "package-lock.json",
  "tsconfig.json",
  "vite.config.js",
  "vercel.json",
  "index.html",
  "bundle.mjs",
  "Aspira.html",
  "test.mjs",
  "pilot.mjs",
  "handoff.mjs",
  "handoff-test.mjs",
  "verify.py",
  "api/v1/sync.js",
  "sync-test.mjs","library-test.mjs","library-check.cjs","progress-test.mjs","progress-check.cjs",
  "sync-check.cjs","share-check.cjs",
  "api/v1/updates.js",
  "monitor.mjs",
  "notify/monitor.gs",
  "notify/email.gs",
  "notify/telegram.gs",
  "reminder-check.cjs",
  "notify-test.mjs",
  "monitor-check.cjs",
  ".github/workflows/events.yml",
  "api/v1/events.js",
  "live-check.cjs",
  "ocr-check.cjs",
  "ai-check.cjs",
  "profile-check.cjs",
  "assistant-check.cjs",
  "discovery-check.cjs",
  "modules-check.cjs",
  "release-check.cjs",
  "semester-check.cjs",
  "storage-check.cjs",
  "handoff-check.cjs",
  ...git("ls-tree", "-r", "--name-only", "HEAD", "src")
    .split("\n")
    .filter((p) => /^src\/[\w-]+\.(tsx?|css)$/.test(p) || p === "src/tram.png"),
];
const name = "Aspira-v" + version;
const zip =
  "releases/" + name + "-" + git("rev-parse", "--short=12", "HEAD") + ".zip";
mkdirSync("releases", { recursive: true });
if (existsSync(zip) || existsSync(zip + ".sha256"))
  throw Error(
    "A package for this commit already exists. Keep or move it before repackaging.",
  );
git(
  "archive",
  "--format=zip",
  "--prefix=" + name + "/",
  "--output=" + zip,
  "HEAD",
  "--",
  ...files,
);
const digest = createHash("sha256").update(readFileSync(zip)).digest("hex");
writeFileSync(zip + ".sha256", digest + "  " + basename(zip) + "\n", {
  flag: "wx",
});
console.log(zip, digest);
