// New, isolated synthetic accounts only. No credentials are logged or written to disk.
const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  const hosted = process.argv[2],
    url = hosted || "https://aspira.test/";
  const db = new Map(),
    errors = [];
  let auth,
    created = false,
    deleted = false,
    secret;
  let sequence = 0;
  const create = async () => {
    const p = await b.newPage({
      serviceWorkers: "block",
      viewport: { width: 1366, height: 850 },
    });
    p.setDefaultTimeout(18000);
    p.on("pageerror", (e) => errors.push(e.name));
    p.on("response", (r) => {
      if (r.url().endsWith("/api/v1/sync"))
        console.log("Sync response", r.status());
    });
    await p.route("**/api/v1/sync", async (route) => {
      const req = route.request(),
        key = req.headers().authorization,
        data = req.postDataJSON();
      assert(!JSON.stringify(data).includes("Synthetic"));
      assert(!secret || !JSON.stringify(data).includes(secret));
      if (data.action === "create") auth = key;
      if (hosted) {
        const response = await route.fetch({ maxRedirects: 0 });
        if (response.ok() && data.action === "create") created = true;
        if (response.ok() && data.action === "delete") deleted = true;
        return route.fulfill({ response });
      }
      const previous = db.get(key);
      if (data.action === "create" && previous)
        return route.fulfill({ status: 409 });
      if (data.action !== "create" && !previous)
        return route.fulfill({ status: 404 });
      if (data.action === "read") return route.fulfill({ json: previous });
      if (previous && data.version !== previous.version)
        return route.fulfill({ status: 409 });
      if (data.action === "delete") {
        db.delete(key);
        return route.fulfill({ json: { deleted: true } });
      }
      const entry = { version: "v" + ++sequence, payload: data.payload };
      db.set(key, entry);
      return route.fulfill({ json: { version: entry.version } });
    });
    if (!hosted)
      await p.route("https://aspira.test/**", (r) => {
        const path = new URL(r.request().url()).pathname;
        if (path === "/api/v1/sync") return r.fallback();
        if (path === "/") return r.fulfill({ path: "dist/index.html" });
        if (/^\/assets\/[\w.-]+$/.test(path))
          return r.fulfill({ path: "dist" + path });
        return r.abort();
      });
    await p.goto(url);
    const button = (name) => p.getByRole("button", { name, exact: true });
    const click = (name) => button(name).click();
    const enter = async () => {
      await click("More");
      await click("Sync");
    };
    const add = async (title) => {
      await click("Today");
      await click("Add task");
      await p.locator("[name=title]").fill(title);
      await click("Create task");
      await p.getByLabel("Complete " + title).waitFor();
    };
    const login = async (key) => {
      await p.getByLabel("Account key", { exact: true }).fill(key);
      await click("Sign in and compare");
    };
    await enter();
    assert.equal(await button("Create cloud account").count(), 0);
    await p.getByLabel("Workspace", { exact: true }).selectOption("personal");
    await p.getByText("No tasks here yet.").waitFor();
    return { p, button, click, enter, add, login };
  };
  try {
    const x = await create(),
      y = await create();
    await x.add("Synthetic first");
    await x.enter();
    await x.click("Create cloud account");
    secret = await x.p.getByLabel("New account key").inputValue();
    assert(await x.button("Create and upload").isDisabled());
    await x.p.getByLabel(/I saved my key/).check();
    await x.click("Create and upload");
    await x.button("Sync now").waitFor();
    await y.add("Synthetic second");
    await y.enter();
    await y.login(secret);
    await y.button("Use cloud copy").waitFor();
    await y.p.setViewportSize({ width: 320, height: 760 });
    assert(
      await y.p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await y.p.setViewportSize({ width: 1366, height: 850 });
    y.p.once("dialog", (d) => d.accept());
    await y.click("Use cloud copy");
    await y.p.getByText(/Other copy saved locally/).waitFor();
    assert.equal(
      await y.p
        .locator("option")
        .filter({ hasText: /Sync copy/ })
        .count(),
      1,
    );
    if (!hosted) await y.p.getByLabel(/Automatically upload/).check();
    await y.add("Synthetic mobile");
    await y.enter();
    if (hosted) await y.click("Sync now");
    await y.p.getByText(/Uploaded encrypted copy/).waitFor({ timeout: 28000 });
    if (!hosted) await y.p.getByLabel(/Automatically upload/).uncheck();
    await x.add("Synthetic offline");
    await x.enter();
    await x.click("Sync now");
    await x.button("Use cloud copy").waitFor();
    x.p.once("dialog", (d) => d.dismiss());
    await x.click("Use local copy");
    await x.button("Use cloud copy").waitFor();
    x.p.once("dialog", (d) => d.accept());
    await x.click("Use local copy");
    await x.p.getByText(/Other copy saved locally/).waitFor();
    await y.click("Sync now");
    await y.button("Use cloud copy").waitFor();
    await y.click("Sign out");
    await y.button("Create cloud account").waitFor();
    await x.p.locator(".sync-panel summary").click();
    x.p.once("dialog", (d) => d.accept());
    await x.click("Delete cloud account");
    await x.p.getByText(/Cloud account deleted/).waitFor();
    await y.login(secret);
    await y.p.getByText(/No cloud copy found/).waitFor();
    await x.click("Today");
    await x.p.getByLabel("Complete Synthetic offline").waitFor();
    const copy = await x.p
      .locator("option")
      .filter({ hasText: /Sync copy/ })
      .first()
      .getAttribute("value");
    await x.p.getByLabel("Workspace", { exact: true }).selectOption(copy);
    await x.p.getByLabel("Complete Synthetic mobile").waitFor();
    assert.equal(db.size, 0);
    assert.deepEqual(errors, []);
    console.log(
      "Two-device sign-in, conflict retention, cancel, conditional updates, sign-out, deletion and local recovery passed",
    );
  } finally {
    if (hosted && created && !deleted && auth) {
      const request = async (data) =>
        fetch(new URL("/api/v1/sync", url), {
          method: "POST",
          headers: {
            origin: new URL(url).origin,
            authorization: auth,
            "content-type": "application/json",
          },
          body: JSON.stringify(data),
        });
      const r = await request({ action: "read" });
      if (r.ok) {
        const { version } = await r.json();
        console.log(
          "Synthetic cleanup status",
          (await request({ action: "delete", version })).status,
        );
      }
    }
    await b.close();
  }
})().catch((e) => {
  console.error(
    e.message.split("Call log")[0].replace(/asp1_[\w-]+/g, "[redacted]"),
  );
  process.exitCode = 1;
});
