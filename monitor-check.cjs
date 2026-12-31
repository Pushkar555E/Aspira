// Real public report when a hosted URL is provided. Browser notifications are simulated locally.
const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({ serviceWorkers: "block" });
    p.setDefaultTimeout(15000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const hosted = process.argv[2],
      url = hosted || "https://aspira.test/";
    let t = Date.parse("2030-01-01T08:00:00Z"),
      calls = 0;
    if (!hosted) {
      await p.clock.setFixedTime(new Date(t));
      await p.addInitScript(() => {
        window.delivered = [];
        Object.defineProperty(window, "Notification", {
          value: {
            permission: "granted",
            requestPermission: async () => "granted",
          },
        });
        navigator.serviceWorker.getRegistration = async () => ({
          showNotification: async (...args) => window.delivered.push(args),
        });
      });
      await p.route("**/*", (r) => {
        const u = new URL(r.request().url());
        if (u.origin !== "https://aspira.test") return r.abort();
        if (u.pathname === "/api/v1/updates") {
          calls++;
          assert.equal(u.search, "");
          const health = { ok: true, checked: t };
          const event = {
            source: "https://example.org/hack",
            start: Date.parse("2030-01-02T10:00Z"),
            end: Date.parse("2030-01-02T12:00Z"),
            title: "Fixtures and tests",
            city: "Online",
          };
          return r.fulfill({
            json: {
              at: t,
              sources: { foss: health, hack: health },
              events: [event],
              changes: [{ ...event, name: "hack", at: t, kind: "New listing" }],
            },
          });
        }
        if (u.pathname === "/") return r.fulfill({ path: "dist/index.html" });
        if (/^\/assets\/[\w.-]+$/.test(u.pathname))
          return r.fulfill({ path: "dist" + u.pathname });
        return r.abort();
      });
    }
    const btn = (name) => p.getByRole("button", { name, exact: true });
    const click = (name) => btn(name).click();
    await p.goto(url);
    await p.getByLabel("Workspace", { exact: true }).selectOption("personal");
    await p.getByText("No tasks here yet.").waitFor();
    await click("Discover");
    assert.equal(calls, 0);
    await click("Load report");
    await p.locator(".hack-event").first().waitFor();
    await p.getByText("Get automatic alerts", { exact: true }).click();
    assert.equal(await p.locator(".monitor a[href*='format=rss']").count(), 1);
    await p.setViewportSize({ width: 320, height: 790 });
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await p.setViewportSize({ width: 1366, height: 850 });
    await p.getByLabel("Online or hybrid only").check();
    assert((await p.locator(".hack-event").count()) > 0);
    if (!hosted) {
      const delivered = () => p.evaluate(() => window.delivered.length);
      await click("Enable browser alerts");
      await btn("Stop browser alerts").waitFor();
      await btn("Refresh report").waitFor();
      assert.equal(await delivered(), 0);
      t += 3600000;
      await p.clock.setFixedTime(new Date(t));
      await click("Refresh report");
      await btn("Refresh report").waitFor();
      assert.equal(await delivered(), 1);
      await click("Refresh report");
      await btn("Refresh report").waitFor();
      assert.equal(await delivered(), 1);
      await click("Stop browser alerts");
      await click("Save for manual checks");
      await p.locator(".listing").first().waitFor();
      await p.reload();
      await p.locator(".listing").first().waitFor();
    } else {
      const result = await p.request.get(
        new URL("/api/v1/updates?format=rss", url).href,
      );
      assert.equal(result.status(), 200);
      assert(result.headers()["content-type"].includes("application/rss+xml"));
      assert(
        await p.evaluate(
          (text) =>
            new DOMParser()
              .parseFromString(text, "application/xml")
              .querySelector("rss > channel > title")?.textContent ===
            "Aspira public event alerts",
          await result.text(),
        ),
      );
    }
    assert.deepEqual(errors, []);
    console.log(
      hosted
        ? "Production report, online events, mobile layout and RSS passed"
        : "Synthetic report, simulated browser alerts, deduplication, manual save and offline reload passed",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
