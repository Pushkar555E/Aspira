const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage();
    p.setDefaultTimeout(9000);
    p.on("pageerror", (e) => console.error(e.message));
    const btn = (name) => p.getByRole("button", { name, exact: true });
    const click = (name) => btn(name).click();
    const field = (name) => p.getByLabel(name, { exact: true });
    const url =
      process.argv[2] ||
      require("node:url").pathToFileURL(
        require("node:path").resolve("dist/Aspira.html"),
      ).href;
    if (!process.argv[2]) await p.context().setOffline(true);
    await p.goto(url);
    if (process.argv[2]) {
      await p.waitForFunction(() => !!navigator.serviceWorker.controller);
      await p.context().setOffline(true);
      await p.reload();
    }
    const requests = [];
    p.on("request", (r) => {
      if (r.url().startsWith("https://example.org")) requests.push(r.url());
    });
    await field("Workspace").selectOption("personal");
    await p.getByText("No tasks here yet.").waitFor();
    await click("Discover");
    await click("Try sample events");
    const cloud = p.getByRole("article", { name: "Cloud Builders Meetup" });
    const act = (name) =>
      cloud.getByRole("button", { name, exact: true }).click();
    await field("Free only").check();
    await field("Filter by city").fill("Kolkata");
    await p.getByText(/2 matches · 1 need fee review/).waitFor();
    await p.setViewportSize({ width: 375, height: 810 });
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await p.setViewportSize({ width: 1366, height: 900 });
    for (let i = 0; i < 4; i++) await act("Run sample check");
    await cloud.getByText(/Stale/).waitFor();
    await click("Inbox");
    await btn("Mark read").waitFor();
    await click("Discover");
    await act("Run sample check");
    await act("Run sample check");
    await act("Remind 1 day before");
    await act("Remove deadline reminder");
    await act("Remind 1 day before");
    await click("Inbox");
    await btn("Dismiss reminder").waitFor();
    assert.equal(await btn("Mark read").count(), 2);
    await btn("Mark read").first().click();
    await p
      .getByText(/Inbox updated/)
      .first()
      .waitFor();
    await p.reload();
    await click("Inbox");
    await btn("Mark read").waitFor();
    await click("Discover");
    await act("Preview calendar");
    await act("Cancel");
    await act("Preview calendar");
    await act("Add fixed block");
    await p.getByText(/Fixed event added/).first().waitFor();
    await click("Discover");
    await cloud.getByText("In calendar").waitFor();
    await act("Pause watch");
    await cloud.getByText("Watch openings").waitFor();
    await field("Event view").selectOption("Past");
    await p.getByText("Open Data Sprint", { exact: true }).waitFor();
    await click("Reset");
    await click("Track event");
    for (const [key, value] of Object.entries({
      title: "Public summit",
      city: "London",
      source: "https://example.org/summit",
      edition: "Winter",
      date: "2090-12-20",
      start: "12:30",
      end: "13:00",
    }))
      await p.locator("[name=" + key + "]").fill(value);
    await p.locator("[name=state]").selectOption("Announced");
    await click("Start tracking");
    await click("Record check");
    await p.locator("[name=state]").selectOption("Open");
    await click("Save check");
    await btn("Record check").waitFor();
    await click("Inbox");
    await p.getByText("Public summit", { exact: true }).first().waitFor();
    assert.equal(await btn("Mark read").count(), 2);
    assert.deepEqual(requests, []);
    console.log(
      "Offline discovery, mobile width, samples, Inbox, calendar and manual checks passed",
    );
  } finally {
    await b.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
