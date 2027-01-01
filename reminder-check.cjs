// Isolated profile. The browser notification API is replaced by an in-memory recorder.
const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  vm = require("node:vm");
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const p = await browser.newPage();
    const errors = [],
      outside = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(12000);
    const url =
      process.argv[2] ||
      require("node:url").pathToFileURL(
        require("node:path").resolve("dist/Aspira.html"),
      ).href;
    p.on("request", (r) => {
      if (
        /^https?:/.test(r.url()) &&
        new URL(r.url()).origin !== new URL(url).origin
      )
        outside.push(r.url());
    });
    if (!process.argv[2]) await p.context().setOffline(true);
    await p.clock.setFixedTime(new Date(2030, 0, 1, 8, 30));
    await p.addInitScript(() => {
      window.delivered = [];
      Object.defineProperty(window, "Notification", {
        value: {
          permission: "granted",
          requestPermission: async () => "granted",
        },
      });
      const mock = async () => ({
        showNotification: async (...args) => window.delivered.push(args),
      });
      if (navigator.serviceWorker)
        navigator.serviceWorker.getRegistration = mock;
      else
        Object.defineProperty(navigator, "serviceWorker", {
          value: { getRegistration: mock },
        });
    });
    await p.goto(url);
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).click();
    const get = async (label) => {
      const [d] = await Promise.all([p.waitForEvent("download"), click(label)]);
      return fs.readFileSync(await d.path(), "utf8");
    };
    await p.getByLabel("Workspace", { exact: true }).selectOption("personal");
    await p.getByText("No tasks here yet.").waitFor();
    await click("Add task");
    await p.locator("[name=title]").fill("Private study");
    await p.locator("[name=remind]").fill("15");
    await click("Create task");
    await p.getByLabel("Complete Private study").waitFor();
    await click("Calendar");
    assert(!(await get("Export all (.ics)")).includes("VALARM"));
    await p.getByLabel("Include reminder alarms").check();
    assert((await get("Export all (.ics)")).includes("TRIGGER:-PT15M"));
    await click("Inbox");
    await p.getByText("Telegram or email when Aspira is closed").click();
    await p.getByLabel("City or online (optional)").fill("Kolkata");
    await p.getByLabel(/Any title keyword/).fill('Cloud, "Web"');
    const email = await get("Download Email script");
    assert(
      email.includes("MailApp") &&
        !email.includes("telegram.org") &&
        !email.includes("Private study"),
    );
    new vm.Script(email);
    await p.getByLabel("Send updates to").selectOption("Telegram");
    const telegram = await get("Download Telegram script");
    assert(
      telegram.includes("allow_paid_broadcast:false") &&
        !telegram.includes("MailApp") &&
        telegram.includes("kolkata"),
    );
    new vm.Script(telegram);
    await p.setViewportSize({ width: 320, height: 780 });
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await p.setViewportSize({ width: 1366, height: 840 });
    await click("Enable personal reminders");
    await p.getByText(/Watching for new reminders/).waitFor();
    await p.clock.setFixedTime(new Date(2030, 0, 1, 8, 45));
    await click("Today");
    await p.waitForFunction(() => window.delivered.length === 1);
    await click("Inbox");
    await click("Calendar");
    assert.equal(await p.evaluate(() => window.delivered.length), 1);
    await p.clock.setFixedTime(new Date(2030, 0, 1, 10, 1));
    await click("Inbox");
    await p.waitForFunction(() => window.delivered.length === 2);
    assert(
      !(await p.evaluate(() => JSON.stringify(window.delivered))).includes(
        "Private study",
      ),
    );
    await click("Stop personal reminders");
    await p.reload();
    await p
      .getByRole("button", { name: "Enable personal reminders" })
      .waitFor();
    assert.deepEqual(errors, []);
    assert.deepEqual(outside, []);
    console.log(
      "Calendar export, private script downloads, simulated reminders, navigation and privacy passed",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
