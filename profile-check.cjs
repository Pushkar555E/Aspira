const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage();
    p.setDefaultTimeout(30000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const btn = (name) => p.getByRole("button", { name, exact: true });
    const click = (name) => btn(name).click();
    const field = (name) => p.getByLabel(name, { exact: true });
    const url =
      process.argv[2] ||
      require("node:url").pathToFileURL(
        require("node:path").resolve("dist/Aspira.html"),
      ).href;
    if (!process.argv[2]) await p.context().setOffline(true);
    await p.clock.setFixedTime(new Date(2027, 0, 8, 7, 0));
    await p.goto(url);
    if (process.argv[2]) {
      await p.waitForFunction(() => !!navigator.serviceWorker.controller);
      await p.context().setOffline(true);
      await p.reload();
    }
    const requests = [];
    p.on("request", (r) => {
      if (
        r.url().startsWith("https://") &&
        new URL(r.url()).origin !== new URL(url).origin
      )
        requests.push(r.url());
    });

    const openProfile = async () => {
      await click("More");
      await click("Profile");
    };
    const saved = () => btn("Edit profile").waitFor();
    await click("Open My workspace");
    await click("Guided setup");
    await field("Preferred name").fill("Discard");
    await click("Next question");
    await click("Cancel setup");
    await click("Use a form");
    assert.equal(await field("Preferred name").inputValue(), "");
    await click("Cancel setup");
    await click("Today");
    await click("Add task");
    await p.locator("[name=title]").fill("Preserve me");
    await click("Create task");
    await p.getByLabel("Complete Preserve me").waitFor();
    await click("Guided setup");
    await field("Preferred name").fill("River");
    await click("Next question");
    await click("Skip question");
    await field("Ambition").fill("Cloud engineer");
    await click("Next question");
    await field("Current goal").fill("Pass exams");
    await click("Switch to form");
    await p.getByLabel("Subjects to practise").fill("Maths, Networks");
    await field("Event city").fill("Kolkata");
    await p.locator(".learner input[type=number]").fill("0");
    await p.getByLabel("Event interests").fill("Cloud");
    await field("Food").check();
    await click("Add class block");
    await field("Class starts").fill("17:00");
    await click("Review profile");
    await p
      .getByRole("alert")
      .filter({ hasText: /weekday/ })
      .waitFor();
    await field("Class starts").fill("08:00");
    await p.setViewportSize({ width: 320, height: 760 });
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await click("Review profile");
    await click("Save profile");
    await saved();
    await p.setViewportSize({ width: 1366, height: 900 });
    await p.reload();
    await saved();
    await click("Draft a goal");
    assert.equal(await field("Goal name").inputValue(), "Pass exams");
    await p.keyboard.press("Escape");
    await click("Today");
    await click("Undo last change");
    await p.getByText("No tasks here yet.").waitFor();
    await p.getByText("Hello, River").waitFor();
    await click("Assistant");
    await click("Plan my focus");
    await p
      .getByText(/Maths.*16:00/)
      .first()
      .waitFor();
    await click("Cancel");
    await click("Study");
    await click("Plan semester");
    await click("Use profile subjects");
    assert.equal(
      await p.getByPlaceholder("One topic per line").inputValue(),
      "Maths\nNetworks",
    );
    await click("Discover");
    await click("Try sample events");
    await p.getByText(/Profile match · Title · Cloud · Food offered/).waitFor();
    assert.equal(await field("Filter by city").inputValue(), "Kolkata");
    assert(await field("Free only").isChecked());
    await openProfile();
    await click("Pause profile");
    await btn("Resume profile").waitFor();
    await click("Discover");
    assert.equal(await field("Filter by city").inputValue(), "");
    assert(!(await field("Free only").isChecked()));
    await openProfile();
    await click("Resume profile");
    await btn("Pause profile").waitFor();
    await click("Edit profile");
    await field("Preferred name").fill("Sky");
    await click("Review profile");
    await click("Save profile");
    await saved();
    const [file] = await Promise.all([
      p.waitForEvent("download"),
      click("Export profile"),
    ]);
    const record = JSON.parse(
      require("node:fs").readFileSync(await file.path(), "utf8"),
    );
    assert.equal(record.profile.name, "Sky");
    assert.equal(record.profile.budget, 0);
    await field("Workspace").selectOption("demo");
    await p.waitForURL(/#today$/);
    await openProfile();
    await btn("Use a form").waitFor();
    assert.equal(await p.getByText("Sky").count(), 0);
    await field("Workspace").selectOption("personal");
    await p.waitForURL(/#today$/);
    await openProfile();
    await saved();
    p.once("dialog", (d) => d.accept());
    await click("Delete profile");
    await btn("Use a form").waitFor();
    await p.reload();
    await btn("Use a form").waitFor();
    const [out] = await Promise.all([
      p.waitForEvent("download"),
      (async () => {
        await click("Backup");
        await click("Download JSON");
      })(),
    ]);
    const json = require("node:fs").readFileSync(await out.path(), "utf8");
    assert.equal(JSON.parse(json).version, 10);
    assert(!json.includes('"learner"'));
    assert(json.includes("Cloud Builders Meetup"));
    assert.deepEqual(errors, []);
    assert.deepEqual(requests, []);
    console.log(
      "Profile setup, review, undo, focus, study topics, discovery, pause, edit, export, isolation and deletion passed",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
