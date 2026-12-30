// Isolated browser context with synthetic tasks only.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict"),
  fs = require("node:fs");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const ctx = await b.newContext({
      hasTouch: true,
      viewport: { width: 1366, height: 850 },
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(5000);
    const url =
      process.argv[2] ||
      require("node:url").pathToFileURL(
        require("node:path").resolve("dist/Aspira.html"),
      ).href;
    if (!process.argv[2]) await ctx.setOffline(true);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(url);
    if (process.argv[2]) {
      await p.waitForFunction(() => !!navigator.serviceWorker.controller);
      await ctx.setOffline(true);
      await p.reload();
    }
    const button = (name) => p.getByRole("button", { name, exact: true });
    const click = (name) => button(name).click();
    const input = p.getByLabel("Message assistant");
    const ask = async (q) => {
      await input.fill(q);
      await input.press("Enter");
    };
    const wait = async (pattern) => p.getByText(pattern).last().waitFor();
    const select = (id) =>
      p.getByLabel("Workspace", { exact: true }).selectOption(id);
    const save = async () => {
      await click("Save preferences");
      await wait(/Preferences saved/);
    };
    const backup = async () => {
      await click("Backup");
      const [dl] = await Promise.all([
        p.waitForEvent("download"),
        click("Download JSON"),
      ]);
      await click("Close");
      return JSON.parse(fs.readFileSync(await dl.path(), "utf8"));
    };
    await select("personal");
    await wait("No tasks here yet.");
    await click("Assistant");
    await ask("I prefer 45 minute sessions");
    await click("Reject");
    await ask("Add Reading tomorrow at 9 AM");
    await wait(/09:00–09:30/);
    await click("Cancel");
    assert.equal((await backup()).plan.tasks.length, 0);
    await ask("I prefer 45 minute sessions");
    await click("Remember");
    await wait(/Preference saved/);
    await ask("Add Reading tomorrow at 9 AM");
    await wait(/09:00–09:45/);
    await click("Apply change");
    await wait(/Applied/);
    await ask("Remind me about Reading 15 minutes before");
    await click("Apply change");
    await wait(/Applied. Show in Inbox/);
    await click("Inbox");
    await wait(/Reading ·/);
    await click("Assistant");
    await ask("Move Reading to 11 AM");

    await click("Today");
    await click("Add task");
    await p.locator("[name=title]").fill("Intervening task");
    await click("Create task");
    await p.getByLabel("Complete Intervening task").waitFor();
    await click("Assistant");
    await click("Apply change");
    await wait(/plan or time changed/);
    const saved = await backup();
    assert.equal(
      saved.plan.tasks.find((t) => t.title === "Reading").start,
      540,
    );
    assert.equal(saved.plan.settings.assistant.minutes, 45);
    assert(!JSON.stringify(saved).includes("I prefer"));
    await p.reload();
    await click("Manage memory");
    await p.getByLabel("Assistant name").fill("Tara");
    await p.getByLabel("Saving preferences").selectOption("Automatic");
    await save();
    await click("Assistant");
    await wait("Tara");
    await ask("I prefer events about robotics");
    await wait(/Saved automatically/);
    await click("Discover mode");
    await click("Show events");
    await wait(/local events · robotics/);
    await click("Manage memory");
    await p.getByLabel("Pause memory").check();
    await save();
    await click("Assistant");
    await ask("I prefer 60 minute sessions");
    await wait(/Use Memory/);
    await click("Manage memory");
    p.once("dialog", (d) => d.accept());
    await click("Forget all");
    await p.waitForFunction(
      () => document.querySelector("input[required]")?.value === "Aspira",
    );
    const erased = await backup();
    assert(!JSON.stringify(erased).includes("robotics"));
    assert(!JSON.stringify(erased).includes("Tara"));
    await click("Undo last change");
    await wait(/Change undone/);
    const after = await backup();
    assert.equal(after.plan.tasks.length, 1);
    assert(!after.plan.settings.assistant);
    await click("Assistant");
    await ask("Complete Reading");
    await click("Apply change");
    await wait(/Applied/);
    await p.reload();
    await click("Undo last change");
    await wait(/Change undone/);
    await ask("Complete Reading");
    for (const width of [320, 360, 390, 768, 1366]) {
      await p.setViewportSize({ width, height: 750 });
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        "overflow " + width,
      );
    }
    await click("Cancel");
    await select("demo");
    await click("Assistant");
    await click("Discover mode");
    await click("Show events");
    assert(!(await p.getByText("Tara").count()));
    assert.deepEqual(errors, []);
    console.log(
      "Assistant review, rejection, stale change, reminders, memory, pause, forget, undo and offline reload passed",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
