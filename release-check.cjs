const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict"),
  axe = require("axe-core");
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const url =
      process.argv[2] ||
      require("node:url").pathToFileURL(
        require("node:path").resolve("dist/Aspira.html"),
      ).href;
    const p = await browser.newPage({
      viewport: { width: 1366, height: 768 },
      reducedMotion: "reduce",
    });
    const errors = [],
      issues = new Map();
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(30000);
    if (!process.argv[2]) await p.context().setOffline(true);
    const btn = (name) => p.getByRole("button", { name, exact: true });
    const ready = () => btn("Review conflict").waitFor();
    const response = await p.goto(url);
    await ready();
    console.log(
      "First demo ready (ms)",
      Math.round(await p.evaluate(() => performance.now())),
    );
    console.log(browser.version(), axe.version);
    if (process.argv[2]) {
      const headers = response.headers();
      assert(
        headers["content-security-policy"]?.includes("frame-ancestors 'none'"),
      );
      assert.equal(headers["x-content-type-options"], "nosniff");
      assert.equal(headers["referrer-policy"], "no-referrer");
      if (url.startsWith("http://127.0.0.1:"))
        await p.evaluate(() =>
          navigator.serviceWorker.register("./sw.js").then(() => true),
        );
      await p.waitForFunction(() => !!navigator.serviceWorker.controller);
      await p.context().setOffline(true);
      await p.reload();
      await ready();
    }
    await p.evaluate(axe.source);
    async function audit(label) {
      const findings = await p.evaluate(async () => {
        const results = await window.axe.run(document, {
          runOnly: {
            type: "tag",
            values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
          },
        });
        return results.violations.map((v) => [
          v.id,
          v.nodes.length,
          v.nodes[0].target,
          v.nodes[0].failureSummary,
        ]);
      });
      for (const [rule, count, target, description] of findings) {
        const key = rule + " " + target;
        if (!issues.has(key)) issues.set(key, [label, count, description]);
      }
    }
    for (const theme of ["light", "dark"]) {
      await p.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
      for (const view of [
        "today",
        "calendar",
        "tasks",
        "study",
        "goals",
        "discover",
        "assistant",
        "inbox",
        "more",
        "profile",
        "settings",
        "modules",
        "memory",
        "analytics",
        "library",
        "automations",
      ]) {
        await p.evaluate((view) => (location.hash = view), view);
        await p.waitForFunction(
          (view) => document.title.toLowerCase().endsWith(view),
          view,
        );
        await audit(theme + " " + view);
      }
    }
    await p.evaluate(() => (location.hash = "today"));
    await ready();
    await btn("Add task").focus();
    await p.keyboard.press("Enter");
    await p.locator("dialog").waitFor();
    await audit("Add task");
    await p.keyboard.press("Escape");
    await p.locator("dialog").waitFor({ state: "detached" });

    assert(await btn("Add task").evaluate((b) => b === document.activeElement));
    await p.keyboard.press("Tab");
    assert(await p.evaluate(() => document.activeElement !== document.body));
    await p.evaluate(() => (location.hash = "settings"));
    await p
      .getByText(
        process.argv[2] ? /Offline app files cached/ : /Standalone file ·/,
      )
      .waitFor();
    await p.evaluate(() =>
      Object.defineProperty(navigator, "storage", {
        configurable: true,
        value: { estimate: async () => ({ usage: 80, quota: 100 }) },
      }),
    );
    await btn("Check again").click();
    await p.getByText(/80% full/).waitFor();
    await p.evaluate(() =>
      Object.defineProperty(navigator, "storage", {
        value: {
          estimate: async () => {
            throw Error();
          },
        },
      }),
    );
    await btn("Check again").click();
    await p.getByText(/estimate unavailable/).waitFor();
    await btn("Open backup").click();
    await p.locator("dialog").waitFor();
    await audit("Backup");
    await p.keyboard.press("Escape");
    await p.locator("dialog").waitFor({ state: "detached" });
    await p.evaluate(() => (location.hash = "today"));
    await ready();
    for (const [width, height] of [
      [360, 780],
      [683, 384],
      [1366, 768],
    ]) {
      await p.setViewportSize({ width, height });
      assert(
        await p.evaluate(
          () =>
            document.documentElement.scrollWidth <= innerWidth &&
            matchMedia("(prefers-reduced-motion: reduce)").matches,
        ),
      );
      await btn("Add task").click();
      await p.locator("dialog").waitFor();
      assert(
        await p
          .locator("dialog")
          .evaluate((d) => d.scrollWidth <= d.clientWidth),
      );
      await p.keyboard.press("Escape");
      await p.locator("dialog").waitFor({ state: "detached" });
    }
    const times = [];
    for (let i = 0; i < 5; i++) {
      await p.reload();
      await ready();
      times.push(Math.round(await p.evaluate(() => performance.now())));
    }
    console.log("Offline reload to demo ready (ms)", times);
    console.log("Keyboard, layout, offline status and storage fallback passed");

    const zoom = await browser.newPage({
      viewport: { width: 683, height: 384 },
      deviceScaleFactor: 2,
      reducedMotion: "reduce",
    });
    if (!process.argv[2]) await zoom.context().setOffline(true);
    await zoom.goto(url);
    await zoom
      .getByRole("button", { name: "Review conflict", exact: true })
      .waitFor();
    for (const route of [
      "today",
      "calendar",
      "assistant",
      "discover",
      "study",
      "profile",
      "settings",
      "modules",
      "inbox",
    ]) {
      await zoom.evaluate((v) => (location.hash = v), route);
      await zoom.waitForFunction(
        (v) => document.title.toLowerCase().endsWith(v),
        route,
      );
      assert(
        await zoom.evaluate(
          () =>
            devicePixelRatio === 2 &&
            document.documentElement.scrollWidth <= innerWidth,
        ),
        route,
      );
    }
    await zoom.close();
    console.log("2x reflow passed");
    console.log("Issues", JSON.stringify(Object.fromEntries(issues)));
    assert.deepEqual(errors, []);
    assert.equal(issues.size, 0);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
