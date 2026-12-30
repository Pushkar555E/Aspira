// Run with playwright-core and Chrome. Uses disposable contexts and a temporary copy.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "aspira-check-"));
const copy = path.join(dir, "Aspira.html");
const url = require("node:url").pathToFileURL(copy).href;
const old = process.argv[2];
const btn = (p, name) => p.getByRole("button", { name, exact: true });
const click = (p, name) => btn(p, name).click();
const select = (p, id) =>
  p.getByLabel("Workspace", { exact: true }).selectOption(id);
const upload = (p, data) =>
  p
    .locator("input[type=file]")
    .setInputFiles({
      name: "backup.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(data)),
    });
async function add(p, title) {
  await click(p, "Add task");
  await p.locator("[name=title]").fill(title);
  await click(p, "Create task");
  await p.getByLabel("Complete " + title).waitFor();
}
async function backup(p) {
  await click(p, "Backup");
  const [dl] = await Promise.all([
    p.waitForEvent("download"),
    click(p, "Download JSON"),
  ]);
  return JSON.parse(fs.readFileSync(await dl.path(), "utf8"));
}
async function run() {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const fresh = async () => {
      const ctx = await browser.newContext();
      const p = await ctx.newPage();
      p.setDefaultTimeout(4500);
      await p.context().setOffline(true);
      return p;
    };
    fs.copyFileSync(old || "dist/Aspira.html", copy);
    const p = await fresh();
    await p.goto(url);
    await select(p, "personal");
    await add(p, "Original");
    await p.getByLabel("Complete Original").click();
    await p.getByText("Task completed", { exact: false }).first().waitFor();
    const legacy = await p.evaluate(() =>
      localStorage.getItem("aspira.v1.personal"),
    );
    if (old) assert(legacy);
    fs.copyFileSync("dist/Aspira.html", copy);
    await p.reload();
    await p.getByText("IndexedDB", { exact: true }).waitFor();
    assert(await p.getByLabel("Complete Original").isChecked());
    await click(p, "Undo last change");
    await p.getByText("Change undone", { exact: false }).first().waitFor();
    await p.reload();
    assert(!(await p.getByLabel("Complete Original").isChecked()));
    assert.equal(
      await p.evaluate(() => localStorage.getItem("aspira.v1.personal")),
      legacy,
    );
    const original = await backup(p);
    assert.equal(original.version, 3);
    for (const bad of [
      {},
      { ...original, version: 99 },
      { ...original, space: "demo" },
      {
        ...original,
        plan: {
          rev: 2,
          tasks: [...original.plan.tasks, ...original.plan.tasks],
        },
      },
    ]) {
      await upload(p, bad);
      await p.getByRole("alert").waitFor();
    }
    await click(p, "Close");
    await p.reload();
    assert.deepEqual(await backup(p), original);
    p.once("dialog", (d) => d.dismiss());
    await click(p, "Clear tasks");
    await click(p, "Close");
    await p.getByLabel("Complete Original").waitFor();
    p.once("dialog", (d) => d.accept("Second"));
    await select(p, "new");
    await p.getByText("No tasks here yet.").waitFor();
    await add(p, "Separate");
    const other = await backup(p);
    assert.equal(other.plan.tasks.length, 1);
    await click(p, "Close");
    await select(p, "personal");
    await p.getByLabel("Complete Original").waitFor();
    assert.equal(await p.getByLabel("Complete Separate").count(), 0);
    console.log(
      "Migration, persistent undo, invalid restores, cancel and profile isolation passed",
    );
    const q = await fresh();
    await q.goto(url);
    await select(q, "personal");
    await q.getByText("No tasks here yet.").waitFor();
    await click(q, "Backup");
    q.on("dialog", (d) => d.accept());
    await upload(q, {
      space: "personal",
      plan: { tasks: original.plan.tasks },
    });
    await q.getByLabel("Complete Original").waitFor();
    await click(q, "Backup");
    await click(q, "Clear tasks");
    await q.getByText("No tasks here yet.").waitFor();
    await click(q, "Undo last change");
    await q.getByLabel("Complete Original").waitFor();
    await click(q, "Backup");
    await upload(q, other);
    await q.getByLabel("Complete Separate").waitFor();
    assert.deepEqual(await backup(q), other);
    console.log(
      "Fresh browser, legacy restore, clear and undo, custom profile restore passed",
    );
    const r = await fresh();
    await r.addInitScript(() => {
      localStorage.setItem("aspira.v1.personal", "broken");
      localStorage.setItem("aspira.v1.space", "personal");
    });
    await r.goto(url);
    await btn(r, "Download original").waitFor();
    r.on("dialog", (d) => d.accept());
    await upload(r, original);
    await r.getByLabel("Complete Original").waitFor();
    assert.equal(
      await r.evaluate(() => localStorage.getItem("aspira.v1.personal")),
      "broken",
    );
    const t = await p.context().newPage();
    t.setDefaultTimeout(4000);
    await t.goto(url);
    await t.getByLabel("Complete Original").waitFor();
    await t.getByLabel("Edit Original").click();
    await p.getByLabel("Complete Original").click();
    await p.getByText("Task completed", { exact: false }).first().waitFor();
    await click(t, "Save changes");
    await t
      .getByText(/Plan changed in another tab/)
      .first()
      .waitFor({ timeout: 4000 });
    assert(await t.getByLabel("Complete Original").isChecked());
    console.log("Recovery and stale tab rejection passed");
    const blocked = await fresh();
    await blocked.addInitScript(() =>
      Object.defineProperty(window, "indexedDB", { value: undefined }),
    );
    await blocked.goto(url);
    await blocked.getByRole("alert").waitFor();
    await btn(blocked, "Retry").waitFor();
    const fail = await fresh();
    await fail.addInitScript(() => {
      const put = IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put = function (...args) {
        if (this.name === "plans") {
          this.transaction.abort();
          return;
        }
        return put.apply(this, args);
      };
    });
    await fail.goto(url);
    await click(fail, "Review conflict");
    await click(fail, "Apply move");
    await fail.getByRole("alert").waitFor();
    await fail.reload();
    await btn(fail, "Review conflict").waitFor();
    console.log("Blocked IndexedDB and failed write rollback passed");
  } finally {
    await browser.close();
    fs.unlinkSync(copy);
    fs.rmdirSync(dir);
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
