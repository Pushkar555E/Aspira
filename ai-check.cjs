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
    p.setDefaultTimeout(12000);
    const url =
      process.argv[2] ||
      require("node:url").pathToFileURL(
        require("node:path").resolve("dist/Aspira.html"),
      ).href;
    if (!process.argv[2]) await ctx.setOffline(true);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.clock.setFixedTime(new Date(2027, 0, 8, 8, 0));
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
    await click("Local AI");
    await p
      .getByRole("status")
      .filter({ hasText: /unavailable here|reports the model|model download/ })
      .waitFor();
    console.log(
      "Native status",
      await p.locator(".local-chat [role=status]").innerText(),
    );
    await click("Back to commands");
    await click("Today");
    await click("Use a form");
    await p.getByLabel("Current goal", { exact: true }).fill("Pass calculus");
    await p.getByLabel("Event city", { exact: true }).fill("Secret city");
    await click("Review profile");
    await click("Save profile");
    await button("Edit profile").waitFor();
    await click("Assistant");
    // Browser API test double. No real model download or prompt.
    await p.evaluate(() => {
      window.testState = {
        created: [],
        questions: [],
        closed: 0,
        state: "downloadable",
      };
      const s = window.testState;
      Object.defineProperty(window, "LanguageModel", {
        configurable: true,
        value: {
          availability: async () => s.state,
          create: async (options) => {
            s.created.push(options.initialPrompts[0].content);
            let n = 0;
            return {
              destroy() {
                s.closed++;
              },
              async prompt(message, { signal, responseConstraint }) {
                s.questions.push(message);
                if (!responseConstraint || signal.aborted) throw Error();
                if (message === "invalid")
                  return '{"reply":"do it","topic":"x","minutes":0}';
                if (message === "hang")
                  return new Promise((resolve, reject) =>
                    signal.addEventListener("abort", reject),
                  );
                if (message === "error") throw Error();
                return JSON.stringify(
                  n++
                    ? {
                        reply: "Try a short block",
                        topic: "Learn derivatives",
                        minutes: 25,
                      }
                    : { reply: "How long do you have?", topic: "", minutes: 0 },
                );
              },
            };
          },
        },
      });
    });
    const state = () => p.evaluate(() => window.testState);
    const send = async (text) => {
      await p.getByLabel("Message local AI").fill(text);
      await click("Send to local AI");
    };
    await click("Local AI");
    await button("Download and start local AI").waitFor();
    assert.equal((await state()).created.length, 0);
    const include = p.getByRole("checkbox", { name: /Include these profile/ });
    assert(!(await include.isChecked()));
    await p.setViewportSize({ width: 320, height: 760 });
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await click("Download and start local AI");
    await send("im stuck w calculus");
    await wait("How long do you have?");
    assert(!(await state()).created[0].includes("Pass calculus"));
    await send("25 mins");
    await click("Preview study block");
    await wait(/Learn derivatives · /);
    await click("Cancel");
    await p.setViewportSize({ width: 1366, height: 850 });
    assert.equal((await backup()).plan.tasks.length, 0);
    await click("Preview study block");
    await p.clock.setFixedTime(new Date(2027, 0, 8, 10, 0));
    await click("Apply change");
    await wait(/Preview again/);
    await click("Preview study block");
    await click("Apply change");
    await wait(/Added to your calendar/);
    const data = await backup();
    assert.equal(data.plan.tasks.length, 1);
    assert(!JSON.stringify(data).includes("stuck w calculus"));
    await click("End AI chat");
    assert.equal((await state()).closed, 1);
    await p.evaluate(() => (window.testState.state = "available"));
    await click("Local AI");
    await include.check();
    await click("Start local AI");
    await send("invalid");
    await wait(/invalid reply/);
    assert((await state()).created[1].includes("Pass calculus"));
    assert(!(await state()).created[1].includes("Secret city"));
    await click("Back to commands");
    await click("Discover mode");
    await click("Local AI");
    await include.check();
    await click("Start local AI");
    await send("hang");
    await click("Stop and exit");
    assert(!(await state()).created[2].includes("Pass calculus"));
    assert((await state()).created[2].includes("Secret city"));
    await click("Local AI");
    await click("Start local AI");
    await send("error");
    await wait(/invalid reply/);
    await click("Back to commands");
    await click("Local AI");
    await click("Start local AI");
    await send("hang");
    await click("Today");
    await click("Assistant");
    await button("Local AI").waitFor();
    assert.equal((await state()).closed, 5);
    await click("Study mode");
    await ask("Show my day");
    await wait(/Learn derivatives/);
    await click("Today");
    await click("Undo last change");
    await wait("No tasks here yet.");
    assert.deepEqual(errors, []);
    console.log(
      "Simulated model consent, multi-turn, preview, apply, privacy, rejection, abort, fallback and undo passed",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
