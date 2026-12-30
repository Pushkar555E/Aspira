const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage();
    p.setDefaultTimeout(30000);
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
    await p.clock.setFixedTime(new Date(2028, 0, 1, 23, 0));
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
    await field("Workspace").selectOption("personal");
    await p.getByText("No tasks here yet.").waitFor();
    const fs = require("node:fs");
    await click("More");
    await click("Settings");
    await p
      .getByText("Aspira v" + require("./package.json").version, {
        exact: true,
      })
      .waitFor();
    await p.setViewportSize({ width: 360, height: 780 });
    await p
      .getByText("MIT License and third-party notices", { exact: true })
      .click();
    assert(
      (
        await p.getByRole("region", { name: "Aspira license" }).innerText()
      ).includes("Aspira contributors"),
    );
    assert(
      (
        await p.getByRole("region", { name: "Dependency licenses" }).innerText()
      ).includes("Mozilla Foundation"),
    );
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    const [file] = await Promise.all([
      p.waitForEvent("download"),
      click("Download sample CSV"),
    ]);
    const buffer = fs.readFileSync(await file.path());
    const normalize = (bytes) => bytes.toString().replaceAll("\r", "").trim();
    assert.equal(
      normalize(buffer),
      normalize(fs.readFileSync("samples/tasks.csv")),
    );
    await click("More");
    await click("Modules");
    const choose = async () => {
      await p
        .getByRole("combobox", { name: "Read one file type" })
        .selectOption("csv");
      await p
        .locator(".module-panel input[type=file]")
        .setInputFiles({
          name: file.suggestedFilename(),
          mimeType: "text/csv",
          buffer,
        });
    };
    await choose();
    await p.getByText(/4 new · 1 duplicate · 2 overlapping/).waitFor();
    assert(await btn("Import 2 tasks").isDisabled());
    await field("Allow adding selected tasks").check();
    await click("Import 2 tasks");
    await p
      .getByText(/Imported 2 tasks/)
      .first()
      .waitFor();
    await p.reload();
    await choose();
    await p.getByText(/2 new · 3 duplicates/).waitFor();
    await click("Cancel import");
    await click("Today");
    await click("Undo last change");
    await p.getByText("No tasks here yet.").waitFor();
    await click("More");
    await click("Tasks");
    assert.equal(await p.locator(".item").count(), 0);
    assert.deepEqual(requests, []);
    console.log(
      "Offline license display, sample download, scoped import, reload, duplicates and undo passed",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
