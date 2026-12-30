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
    // Reload emits request events even when the service worker serves cached files.
    const requests = new Set();
    p.on("request", (r) => {
      if (/^https?:/.test(r.url())) requests.add(r);
    });
    p.on("response", (response) => {
      const r = response.request();
      const asset = new URL(r.url());
      if (
        response.fromServiceWorker() &&
        r.method() === "GET" &&
        asset.origin === new URL(url).origin &&
        !asset.search &&
        (asset.pathname === "/" ||
          /^\/assets\/(index|pdf|tram)-[\w-]+\.(js|css|png)$/.test(
            asset.pathname,
          ))
      )
        requests.delete(r);
    });
    await field("Workspace").selectOption("personal");
    await p.getByText("No tasks here yet.").waitFor();
    await click("Study");
    await click("Plan semester");
    const file = p.locator(".semester input[type=file]");
    await file.setInputFiles(fixture(true));
    await p.getByText(/No readable text/).waitFor();
    assert(await btn("Preview plan").isDisabled());
    await field("Manual topics").fill("One manual topic");
    await click("Add topics");
    await click("Remove topic 1");
    await file.setInputFiles(fixture());
    await p.getByText(/10 lines added/).waitFor();
    assert.equal(await field("Topic 10").inputValue(), "Topic 10");
    await field("Topic 6").fill("Queues");
    await field("Course name").fill("Data structures");
    await field("Start date").fill("2090-01-02");
    await field("Exam date").fill("2090-02-01");
    await click("Select all");
    for (const width of [320, 360, 1366]) {
      await p.setViewportSize({ width, height: 800 });
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        "Overflow at " + width,
      );
    }
    await field("Course min per day").fill("1");
    await click("Preview plan");
    assert(await btn("Apply semester plan").isDisabled());
    await click("Back to review");
    await field("Course min per day").fill("120");
    await click("Preview plan");
    await click("Back to review");
    await click("Preview plan");
    await click("Apply semester plan");
    await btn("Export week (.ics)").waitFor();
    await p.reload();
    const download = async (name) => {
      const [dl] = await Promise.all([p.waitForEvent("download"), click(name)]);
      return fs.readFileSync(await dl.path(), "utf8");
    };
    const ics = await download("Export week (.ics)");
    assert(ics.includes("SUMMARY:Queues"));
    assert(
      (await download("Export all (.ics)")).includes(
        "SUMMARY:Revise Data structures",
      ),
    );
    await click("Study");
    await field("Search tasks").fill("Queues");
    assert.equal(await btn("Edit Queues").count(), 2);
    await btn("Edit Queues").first().click();
    await p.getByText(/Source · syllabus.pdf · p. 2/).waitFor();
    await p.locator("dialog input[type=file]").setInputFiles(fixture(true));
    await p.getByText(/does not match the original/).waitFor();
    await p.locator("dialog input[type=file]").setInputFiles(fixture());
    await p.getByRole("link", { name: "Open page 2" }).waitFor();
    await click("Close");
    await click("Backup");
    const archive = JSON.parse(await download("Download JSON"));
    assert.equal(
      archive.plan.tasks.find((t) => t.title === "Queues").source.page,
      2,
    );
    const parts = archive.plan.tasks.filter((t) => t.title === "Queues");
    assert.deepEqual(
      parts.map((t) => t.end - t.start),
      [15, 30],
    );
    assert(parts.every((t) => t.source.page === 2));
    assert.equal(archive.plan.settings.goals.length, 1);
    await click("Close");
    await click("Undo last change");
    await p.getByText("No matching tasks.").waitFor();
    await click("Backup");
    p.once("dialog", (d) => d.accept());
    await p.locator("dialog input[type=file]").setInputFiles({
      name: "backup.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(archive)),
    });
    await btn("Edit Queues").nth(1).waitFor();
    assert.deepEqual(
      Array.from(requests, (r) => r.url()),
      [],
    );
    console.log(
      "Offline PDF review, image-only fallback, page references, ICS, undo and restore passed",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
