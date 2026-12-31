// Local synthetic workspace and feed fixtures. Pass the deployed URL to check public listings.
const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict"),
  fs = require("node:fs");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const ctx = await b.newContext({
      serviceWorkers: "block",
      viewport: { width: 1366, height: 850 },
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(59000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const hosted = process.argv[2];
    const url = hosted || "https://aspira.test/";
    let now = Date.parse("2029-12-01T08:00:00Z"),
      state = "Announced",
      requests = 0;
    if (!hosted) {
      await p.clock.setFixedTime(new Date(now));
      await p.route("**/*", async (r) => {
        const u = new URL(r.request().url());
        if (u.origin !== "https://aspira.test") return r.abort();
        if (u.pathname === "/api/v1/events") {
          requests++;
          assert.equal(u.search, "");
          assert.equal(r.request().method(), "GET");
          if (state === "Error")
            return r.fulfill({ status: 503, body: "unavailable" });
          return r.fulfill({
            json: {
              checked: now,
              partial: false,
              events: [
                {
                  source: "https://fossunited.org/c/kolkata/fixture",
                  title: "Cloud meetup",
                  city: "KOLKATA",
                  start: Date.parse("2030-01-05T10:00Z"),
                  end: Date.parse("2030-01-05T11:00Z"),
                  state,
                  facts: { Fee: "Free", Merchandise: "Offered" },
                },
              ],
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
    assert.equal(requests, 0);
    const check = async () => {
      await click("Check live events");
      await p
        .locator(".public-events:not(.monitor) [role=status]")
        .filter({ hasText: /Source checked|Could not verify/ })
        .waitFor();
    };
    await check();
    console.log((await p.locator(".public-events:not(.monitor)").innerText()).slice(-540));
    assert((await p.locator(".public-result").count()) > 0);
    await p.setViewportSize({ width: 320, height: 820 });
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await p.setViewportSize({ width: 1366, height: 850 });
    await btn("Watch this event").first().click();
    const listing = p.locator(".listing").first();
    await listing.waitFor();
    await p.reload();
    await listing.waitFor();
    if (!hosted) {
      assert.equal(requests, 1);
      const advance = async (next) => {
        now += 31 * 60000;
        state = next;
        await p.clock.setFixedTime(new Date(now));
        await check();
      };
      for (const next of ["Open", "Open", "Error", "Closed", "Open"])
        await advance(next);
      await click("Inbox");
      await btn("Mark read").first().waitFor();
      assert.equal(await btn("Mark read").count(), 2);
      await click("Discover");
      await click("Pause watch");
      await advance("Closed");
      assert.equal(await listing.locator(".status-chip").textContent(), "Open");
    }
    await click("Backup");
    const [dl] = await Promise.all([
      p.waitForEvent("download"),
      click("Download JSON"),
    ]);
    const json = JSON.parse(fs.readFileSync(await dl.path(), "utf8"));
    assert.equal(json.plan.settings.listings.length, 1);
    assert.equal(json.plan.tasks.length, 0);
    assert.deepEqual(errors, []);
    console.log(
      hosted
        ? "Live listing, watch, reload and backup passed"
        : "Fixture opening, repeat, timeout, reopening, pause and backup passed",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
