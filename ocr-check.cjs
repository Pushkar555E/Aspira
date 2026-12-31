// Synthetic PDFs only. No local user files or persistent profiles.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict"),
  fs = require("node:fs");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage();
    p.setDefaultTimeout(30000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (msg) => {
      if (msg.type() === "error") console.error(msg.text().slice(0, 180));
    });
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
          /^\/assets\/(index|pdf|tram|ocr)-[\w-]+\.(js|css|png)$/.test(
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
    const jpeg = await p.evaluate(() => {
      const c = document.createElement("canvas");
      c.width = 1200;
      c.height = 900;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.fillStyle = "black";
      ctx.font = "bold 52px Arial";
      [
        "Introduction to Algebra",
        "Advanced Calculus",
        "Computer Networks",
      ].forEach((t, i) => ctx.fillText(t, 110, 190 + i * 120));
      return c.toDataURL("image/jpeg", 0.95).split(",")[1];
    });
    const bytes = Buffer.from(jpeg, "base64").toString("latin1");
    const op = "q 600 0 0 450 0 0 cm /Scan Do Q";
    const page =
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 450] /Resources << /XObject << /Scan 6 0 R >> >> /Contents 5 0 R >>";
    const objects = [
      "<< /Type /Catalog /Pages 2 0 R >>",
      "<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>",
      page,
      page,
      "<< /Length " + op.length + " >>\nstream\n" + op + "\nendstream",
      "<< /Type /XObject /Subtype /Image /Width 1200 /Height 900 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " +
        bytes.length +
        " >>\nstream\n" +
        bytes +
        "\nendstream",
    ];
    let pdf = "%PDF-1.4\n",
      xref = "xref\n0 7\n0000000000 65535 f \n";
    objects.forEach((o, i) => {
      xref += String(pdf.length).padStart(10, "0") + " 00000 n \n";
      pdf += i + 1 + " 0 obj\n" + o + "\nendobj\n";
    });
    await file.setInputFiles({
      name: "scan.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(
        pdf +
          xref +
          "trailer\n<< /Size 7 /Root 1 0 R >>\nstartxref\n" +
          pdf.length +
          "\n%%EOF\n",
        "latin1",
      ),
    });
    await p.getByText(/No readable text/).waitFor();
    const run = () => click("Run English OCR");
    const pages = field("Pages for OCR");
    assert.equal(await pages.inputValue(), "1, 2");
    await pages.fill("3");
    await run();
    await p.getByText(/Choose up to five/).waitFor();
    await pages.fill("1,2");
    await run();
    await click("Cancel OCR");
    await p.getByText(/OCR cancelled/).waitFor();
    assert.equal(await field("Topic 1").count(), 0);
    await run();
    await p.getByText(/new OCR lines|OCR could not/).waitFor();
    assert.equal(
      await field("Topic 1").inputValue(),
      "Introduction to Algebra",
    );
    assert.equal(await field("Topic 5").inputValue(), "Advanced Calculus");
    assert(await btn("Preview plan").isDisabled());
    const mins = p.locator(".topic-row input[type=number]");
    assert.deepEqual(
      await mins.evaluateAll((nodes) => nodes.map((n) => n.value)),
      ["30", "75", "45", "30", "75", "45"],
    );
    await pages.fill("2");
    await run();
    await p.getByText(/0 new OCR lines/).waitFor();
    assert.equal(await mins.count(), 6);
    await p.setViewportSize({ width: 320, height: 840 });
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await p.setViewportSize({ width: 1366, height: 840 });
    await click("Release PDF");
    await field("Topic 5").fill("Calculus practice");
    await mins.nth(4).fill("25");
    await field("Include topic 5").check();
    await field("Course name").fill("Maths");
    await click("Preview plan");
    await click("Apply semester plan");
    await btn("Export week (.ics)").waitFor();
    await p.reload();
    await click("Backup");
    const [dl] = await Promise.all([
      p.waitForEvent("download"),
      click("Download JSON"),
    ]);
    const json = fs.readFileSync(await dl.path(), "utf8");
    const task = JSON.parse(json).plan.tasks.find(
      (t) => t.title === "Calculus practice",
    );
    assert.equal(task.source.page, 2);
    assert.equal(task.end - task.start, 25);
    assert(!json.includes("Computer Networks"));
    assert(!json.includes(jpeg.slice(0, 80)));
    assert.deepEqual(errors, []);
    assert.deepEqual(
      [...requests].map((r) => r.url()),
      [],
    );
    console.log(
      "Offline image-only PDF OCR, cancellation, estimates, duplicates, review and private backup passed",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
