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
    await p.clock.setFixedTime(new Date(2028, 0, 1, 23, 0));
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
    await btn("Remove samples").waitFor();
    const modules = async () => {
      await click("More");
      await click("Modules");
      await p.getByText("File permissions", { exact: true }).waitFor();
    };
    await modules();
    await field("Enable Discover").click();
    await btn("Discover").waitFor({ state: "detached" });
    await p.reload();
    await click("Assistant");
    assert.equal(await btn("Discover").count(), 0);
    await p.goto(url + "#discover");
    await p.getByText(/Discover is off/).waitFor();
    await field("Enable Discover").click();
    await btn("Remove samples").waitFor();
    await field("Event view").selectOption("Watching");
    await p.getByText("Cloud Builders Meetup", { exact: true }).waitFor();
    await modules();
    const access = p.getByRole("combobox", { name: "Read one file type" });
    const csv = Buffer.from(
      "title,date,start,end,notes\nPublic item,2030-01-02,10:00,11:00,ignored\nPrivate item,2030-01-02,12:00,13:00,hidden",
    );
    async function choose(ext, buffer) {
      await access.selectOption(ext);
      await p
        .locator(".module-panel input[type=file]")
        .setInputFiles({
          name: "tasks." + ext,
          mimeType: "application/octet-stream",
          buffer,
        });
    }
    await choose("csv", csv);
    await p.getByText(/2 new · 0 duplicates/).waitFor();
    assert(await btn("Import 2 tasks").isDisabled());
    await field("Allow adding selected tasks").check();
    await click("Revoke import");
    assert.equal(await btn("Import 2 tasks").count(), 0);
    await choose("csv", csv);
    await field("Allow adding selected tasks").check();
    await p.setViewportSize({ width: 320, height: 750 });
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await p.setViewportSize({ width: 1366, height: 900 });
    await click("Import 2 tasks");
    await p
      .getByText(/Imported 2 tasks/)
      .first()
      .waitFor();
    await choose("csv", csv);
    await p.getByText(/0 new · 2 duplicates/).waitFor();
    await field("Allow selected calendar export").check();
    await click("Revoke import");
    await p.getByLabel(/Public item/).check();
    const [exported] = await Promise.all([
      p.waitForEvent("download"),
      click("Download selected (1)"),
    ]);
    const content = require("node:fs").readFileSync(
      await exported.path(),
      "utf8",
    );
    assert(
      content.includes("Public item") &&
        !content.includes("Private item") &&
        !content.includes("ignored"),
    );
    assert(!(await field("Allow selected calendar export").isChecked()));
    await choose("xlsx", fixture());
    await p.getByText(/1 new · 0 duplicates/).waitFor();
    await choose("xlsx", fixture(true));
    await p
      .getByRole("alert")
      .filter({ hasText: /formulas/ })
      .waitFor();
    await field("Enable Rewards").click();
    await p
      .locator(".module-panel input[type=file]")
      .waitFor({ state: "detached" });
    await click("Today");
    await click("Undo last change");
    await p.getByText("No tasks here yet.").waitFor();
    await click("More");
    await click("Rewards");
    await p.getByText(/0 completed in this workspace/).waitFor();
    await field("Workspace").selectOption("demo");
    await modules();
    assert(!(await field("Enable Rewards").isChecked()));
    assert.deepEqual(requests, []);
    console.log(
      "Module routing, watch retention, offline imports, XLSX rejection, export scope, revocation, undo and isolation passed",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
// Minimal deflated OOXML worksheet fixture
function fixture(formula = false) {
  const z = require("node:zlib");
  const xml = Buffer.from(
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' +
      [
        ["title", "date", "start", "end"],
        ["Sheet item", "2030-01-03", "13:00", "14:00"],
      ]
        .map(
          (row, i) =>
            "<row>" +
            row
              .map(
                (v, j) =>
                  '<c r="' +
                  "ABCD"[j] +
                  (i + 1) +
                  '" t="inlineStr">' +
                  (formula ? "<f>1+1</f>" : "") +
                  "<is><t>" +
                  v +
                  "</t></is></c>",
              )
              .join("") +
            "</row>",
        )
        .join("") +
      "</sheetData></worksheet>",
  );
  const compressed = z.deflateRawSync(xml),
    name = Buffer.from("xl/worksheets/sheet1.xml");
  const header = Buffer.alloc(30),
    central = Buffer.alloc(46),
    end = Buffer.alloc(22);
  header.writeUInt32LE(0x04034b50);
  header.writeUInt16LE(20, 4);
  header.writeUInt16LE(8, 8);
  header.writeUInt32LE(z.crc32(xml), 14);
  header.writeUInt32LE(compressed.length, 18);
  header.writeUInt32LE(xml.length, 22);
  header.writeUInt16LE(name.length, 26);
  central.writeUInt32LE(0x02014b50);
  header.copy(central, 6, 4, 30);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(1, 8);
  end.writeUInt16LE(1, 10);
  end.writeUInt32LE(central.length + name.length, 12);
  end.writeUInt32LE(header.length + name.length + compressed.length, 16);
  return Buffer.concat([header, name, compressed, central, name, end]);
}
