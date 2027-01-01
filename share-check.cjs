// Disposable synthetic checklists only. Never print invitation or owner codes.
const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict");
(async () => {
  const hosted = process.argv[2],
    url = hosted || "https://aspira.test/";
  const { makeHandler } = await import("./api/v1/sync.js");
  let saved,
    seq = 0,
    cleanup;
  const handler = makeHandler({
    async get() {
      return (
        saved && {
          stream: new Response(saved.body).body,
          blob: { size: saved.body.length, etag: saved.version },
        }
      );
    },
    async put(_, body) {
      saved = { body, version: "test" + ++seq };
      return { etag: saved.version };
    },
    async del() {
      saved = null;
    },
  });
  const b = await chromium.launch({ channel: "chrome" });
  async function page() {
    const p = await b.newPage({ serviceWorkers: "block" });
    p.setDefaultTimeout(13000);
    await p.route("**/*", async (r) => {
      const req = r.request(),
        path = new URL(req.url()).pathname;
      if (path === "/api/v1/sync") {
        const data = req.postDataJSON(),
          headers = await req.allHeaders();
        assert.equal(data.scope, "share");
        assert(
          !/Synthetic|Private partner|own1\.|join2\.|join1\./.test(
            req.postData(),
          ),
        );
        if (hosted) {
          const response = await r.fetch({ maxRedirects: 0 });
          console.log(data.action, response.status());
          if (response.ok() && data.action === "create")
            cleanup = { id: data.id, auth: headers.authorization };
          if (response.ok() && data.action === "delete") cleanup = null;
          return r.fulfill({ response });
        }
        return handler(
          {
            method: "POST",
            headers: { ...headers, host: "aspira.test" },
            body: data,
            url: path,
          },
          {
            setHeader() {},
            status(status) {
              this.code = status;
              return this;
            },
            json(json) {
              return r.fulfill({ status: this.code, json });
            },
          },
        );
      }
      if (hosted) return r.continue();
      if (path === "/") return r.fulfill({ path: "dist/index.html" });
      if (/^\/assets\/[\w.-]+$/.test(path))
        return r.fulfill({ path: "dist" + path });
      return r.abort();
    });
    await p.goto(url);
    await p.getByLabel("Workspace", { exact: true }).selectOption("personal");
    await p.getByText("No tasks here yet.").waitFor();
    const btn = (name) => p.getByRole("button", { name, exact: true }),
      click = (name) => btn(name).click();
    const enter = async () => {
      await click("More");
      await click("Sharing");
    };
    const join = async (code) => {
      await p.getByLabel("Invitation or owner code").fill(code);
      await click("Open checklist");
    };
    return { p, btn, click, enter, join };
  }
  try {
    const a = await page(),
      g = await page();
    for (const title of ["Synthetic selected", "Synthetic private"]) {
      await a.click("Add task");
      await a.p.locator("[name=title]").fill(title);
      await a.click("Create task");
      await a.p.getByLabel("Complete " + title).waitFor();
    }
    await a.enter();
    await g.enter();
    for (const role of ["viewer", "editor"]) {
      await a.p.getByLabel(/Synthetic selected/).check();
      await a.p.getByLabel("Invitation access").selectOption(role);
      await a.click("Review selection (1)");
      assert.equal(
        await a.p
          .locator(".sharing")
          .getByText(/Synthetic private/)
          .count(),
        0,
      );
      const owner = await a.p
        .getByLabel("Owner code", { exact: true })
        .inputValue();
      assert(await a.btn("Upload checklist").isDisabled());
      await a.p.getByLabel("I saved my owner code").check();
      await a.click("Upload checklist");
      const invite = await a.p
        .getByLabel("Invitation code (" + role + ")")
        .inputValue();
      await a.click("Close checklist");
      await a.join(owner);
      await a.btn("Delete checklist for everyone").waitFor();
      await g.join(invite);
      await g.btn("Refresh checklist").waitFor();
      await g.p.setViewportSize({ width: 320, height: 700 });
      assert(
        await g.p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      assert.equal(await g.btn("Delete checklist for everyone").count(), 0);
      if (role === "viewer") {
        await g.p.getByText(/Synthetic selected/).waitFor();
        assert.equal(await g.btn("Save shared edits").count(), 0);
      } else {
        await g.p.getByLabel(/Task 1/).fill("Synthetic update");
        await a.p.getByLabel(/Task 1/).fill("Synthetic draft");
        await g.click("Save shared edits");
        await g.p.getByText("Shared edits saved.").waitFor();
        await a.click("Save shared edits");
        await a.p.getByText(/Refresh to compare/).waitFor();
        await a.click("Refresh checklist");
        await a.p.getByText(/Newer shared copy/).waitFor();
        assert.equal(
          await a.p.getByLabel(/Task 1/).inputValue(),
          "Synthetic draft",
        );
        a.p.once("dialog", (d) => d.accept());
        await a.click("Load newer copy");
        assert.equal(
          await a.p.getByLabel(/Task 1/).inputValue(),
          "Synthetic update",
        );
      }
      if (role === "viewer") {
        await a.p
          .getByLabel("Private invitation label")
          .fill("Private partner");
        await a.click("Create invitation");
        const second = await a.p
          .getByLabel("Private partner code (viewer)")
          .inputValue();
        await a.click("Close checklist");
        await a.join(owner);
        assert(
          (await a.p
            .getByLabel("Private partner code (viewer)")
            .inputValue()) === second,
        );
        await g.click("Close checklist");
        await g.join(second);
        await g.p.getByText(/Synthetic selected/).waitFor();
        const row = a.p
          .locator(".share-task")
          .filter({ hasText: "Private partner" });
        a.p.once("dialog", (d) => d.accept());
        await row.getByText("Make editor").click();
        await a.p.getByLabel("Private partner code (editor)").waitFor();
        await g.click("Refresh checklist");
        await g.btn("Save shared edits").waitFor();
        await g.p.getByLabel(/Task 1/).fill("Synthetic second");
        await g.click("Save shared edits");
        await g.p.getByText("Shared edits saved.").waitFor();
        await a.click("Refresh checklist");

        await a.p
          .locator('.share-task input[value="Synthetic second"]')
          .waitFor();
        a.p.once("dialog", (d) => d.accept());
        await row.getByText("Remove invitation").click();
        await row.waitFor({ state: "detached" });
        await g.click("Refresh checklist");
        await g.p.getByText(/Checklist unavailable/).waitFor();
        await g.click("Close checklist");
        await g.join(invite);
        await g.p.getByText(/Synthetic second/).waitFor();
        console.log(
          "Individual code recovery, promotion, edit, removal and unaffected original passed",
        );
      }
      a.p.once("dialog", (d) => d.accept());
      await a.click("Delete checklist for everyone");
      await a.p.getByText(/Access revoked/).waitFor();
      await g.click("Close checklist");
      await g.join(invite);
      await g.p.getByText(/Checklist unavailable/).waitFor();
    }
    await a.click("Today");
    await a.p.getByLabel("Complete Synthetic selected").waitFor();
    console.log(
      "Both roles, owner recovery, conflicting edits, narrow layout, revocation and private tasks passed",
    );
  } finally {
    await b.close();
    if (cleanup) {
      const request = async (action, version) =>
        fetch(new URL("/api/v1/sync", url), {
          method: "POST",
          redirect: "error",
          headers: {
            origin: new URL(url).origin,
            authorization: cleanup.auth,
            "content-type": "application/json",
          },
          body: JSON.stringify({
            scope: "share",
            id: cleanup.id,
            action,
            version,
          }),
        });
      const current = await request("read");
      if (current.ok)
        assert((await request("delete", (await current.json()).version)).ok);
      else assert.equal(current.status, 404);
    }
  }
})().catch((e) => {
  console.error(e.name, e.message.split("Call log")[0]);
  process.exitCode = 1;
});
