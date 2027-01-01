// Synthetic tasks only. No local user files or persistent profiles.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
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

    const more = async (name) => {
      await click("More");
      await click(name);
    };
    await more("Analytics");
    await p.getByText("2 of 6 tasks done", { exact: false }).waitFor();
    assert.equal(await p.locator(".week-chart button").count(), 7);
    await p.setViewportSize({ width: 320, height: 740 });
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    assert(
      await p
        .locator(".week-track b")
        .nth(4)
        .evaluate((el) => el.getBoundingClientRect().width > 0),
    );
    await p.setViewportSize({ width: 1366, height: 768 });
    await click("Next week");
    await p.getByText("No tasks scheduled this week.").waitFor();
    await click("Previous week");
    await click("Review this week");
    await field("What worked?").fill("Synthetic reflection");
    await field("What will you try next week?").fill("Start earlier");
    await click("Today");
    await more("Analytics");
    assert.equal(
      await p.getByRole("textbox", { name: "What worked?" }).inputValue(),
      "Synthetic reflection",
    );
    await click("Save to Library");
    await p.getByText("Review saved in Library").first().waitFor();
    await p.reload();
    await click("Library");
    await p.getByText(/Synthetic reflection/).waitFor();
    await more("Modules");
    assert(!(await field("Enable Rewards").isChecked()));
    await field("Enable Rewards").click();
    await p.waitForFunction(
      () => document.querySelector('[aria-label="Enable Rewards"]')?.checked,
    );
    await more("Rewards");
    await p.getByText("2 completed in this workspace").waitFor();
    await p.getByText("Current streak", { exact: false }).waitFor();
    await more("Modules");
    await field("Enable Rewards").click();
    await p.waitForFunction(
      () => !document.querySelector('[aria-label="Enable Rewards"]')?.checked,
    );
    await click("More");
    assert.equal(await btn("Rewards").count(), 0);
    await click("Analytics");
    await p.getByText("2 of 6 tasks done", { exact: false }).waitFor();
    await field("Workspace").selectOption("personal");
    await more("Analytics");
    await p.getByText("No tasks scheduled this week.").waitFor();
    await click("Library");
    assert.equal(await p.getByText(/Synthetic reflection/).count(), 0);
    console.log(
      "Offline review, charts, 320px layout, saved reflection, opt-in rewards and workspace isolation passed",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
