// Synthetic PDFs only. No local user files or persistent profiles.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict"),
  fs = require("node:fs");
function fixture(blank = false) {
  const stream = (base) => {
    const text = blank
      ? "q 100 0 0 100 50 500 cm BI /W 1 /H 1 /CS /G /BPC 8 /F /AHx ID 7F> EI Q"
      : "BT /F1 12 Tf 50 720 Td 20 TL " +
        Array.from(
          { length: 5 },
          (_, i) => "(Topic " + (base + i) + ") Tj T*",
        ).join(" ") +
        " ET";
    return "<< /Length " + text.length + " >>\nstream\n" + text + "\nendstream";
  };
  const page = (id) =>
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> >> /Contents " +
    id +
    " 0 R >>";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>",
    page(5),
    page(6),
    stream(1),
    stream(6),
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let data = "%PDF-1.4\n",
    xref = "xref\n0 8\n0000000000 65535 f \n";
  objects.forEach((o, i) => {
    xref += String(data.length).padStart(10, "0") + " 00000 n \n";
    data += i + 1 + " 0 obj\n" + o + "\nendobj\n";
  });
  return {
    name: "syllabus.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(
      data +
        xref +
        "trailer\n<< /Size 8 /Root 1 0 R >>\nstartxref\n" +
        data.length +
        "\n%%EOF\n",
    ),
  };
}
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

    await field("Workspace").selectOption("personal");
    await click("Library");
    await click("New note");
    await field("Note title").fill("Queues");
    await field("Note text").fill("Synthetic private");
    await click("Add checklist item");
    await field("Item 1").fill("Finish exercise");
    await field("Save as template").check();
    await click("Save entry");
    await click("Use template");
    await field("Note title").fill("Queues copy");
    await click("Save entry");
    await field("Finish exercise").click();
    await p
      .getByText(/Checklist updated/)
      .first()
      .waitFor();
    await p.reload();
    await field("Finish exercise").waitFor();
    assert(await field("Finish exercise").isChecked());
    await field("Search the library").fill("PRIVATE");
    await p.getByText("Queues copy", { exact: true }).waitFor();
    await field("Search the library").fill("");
    await click("PDF · 0");
    await field("Search a local syllabus").setInputFiles(fixture());
    await p.getByText("Topic 8", { exact: true }).waitFor();
    await field("Search the library").fill("Topic 8");
    await click("Note on this page");
    await click("Save entry");
    const source = p.locator(".notebook .source input");
    await source.setInputFiles(fixture(true));
    await p.getByText(/does not match/).waitFor();
    await source.setInputFiles(fixture());
    assert(
      (await p.getByText("Open page 2").getAttribute("href")).endsWith(
        "#page=2",
      ),
    );
    await p.setViewportSize({ width: 320, height: 740 });
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await p.setViewportSize({ width: 1366, height: 768 });
    await field("Workspace").selectOption("demo");
    await click("Library");
    await click("Tasks · 6");
    await p.getByRole("button", { name: "Add linked note" }).first().click();
    await click("Save entry");
    await p.getByText(/Linked task/).waitFor();
    assert.equal(await p.getByText("Synthetic private").count(), 0);
    p.once("dialog", (d) => d.accept());
    await click("Delete entry");
    await p.getByText(/Start a note/).waitFor();
    await click("Today");
    await click("Undo last change");
    await p.getByText("Change undone", { exact: false }).first().waitFor();
    await click("Library");
    await p.getByText(/Linked task/).waitFor();
    console.log(
      "Offline templates, checklists, search, task linking, PDF verification, narrow layout, isolation, delete and undo passed",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
