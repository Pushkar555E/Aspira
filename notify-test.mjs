import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { dueReminders } from "./src/reminders.ts";
import { calendar } from "./src/calendar.ts";
import { createListing, evidence, observe } from "./src/discovery.ts";
const now = +new Date("2030-01-01T09:00:00");
const q = { enabled: false, start: "22:00", end: "07:00" };
const task = {
  id: "abc",
  kind: "Study",
  start: 555,
  end: 600,
  date: "2030-01-01",
  title: "Private",
  done: false,
  remind: 15,
};
const due = (at, t = task, quiet = q) =>
  dueReminders([t], [], at, now - 1, quiet);
assert.equal(due(now - 1).length, 0);
assert.equal(due(now).length, 1);
assert.equal(due(now, { ...task, done: true }).length, 0);
assert.equal(due(now, { ...task, start: 575 }).length, 0);
assert.equal(
  due(now, task, { enabled: true, start: "08:00", end: "09:30" }).length,
  0,
);
assert.equal(due(now + 3600000)[0].kind, "unfinished study session");
assert.equal(due(now + 25 * 3600000).length, 0);
const e = createListing(
  {
    date: task.date,
    start: 720,
    end: 780,
    title: "Fiction",
    city: "City",
    deadline: now + 86400000,
    source: "https://example.org/event",
    edition: "2030",
  },
  "event",
  "Closed",
  evidence({}, now - 1),
  now - 1,
);
const opened = observe({ ...e, reminder: true }, "Open", now);
assert.equal(dueReminders([], [opened], now, now - 1, q).length, 2);
assert.equal(
  dueReminders([], [{ ...opened, sample: true }], now, now - 1, q).length,
  0,
);
const file = (tasks, enabled) =>
  calendar(tasks, "space", new Date(now - 60000), enabled);
assert(!file([task]).includes("VALARM"));
assert(file([task], true).includes("TRIGGER:-PT15M"));
assert(file([{ ...task, remind: 0 }], true).includes("TRIGGER:PT0M"));
assert(!file([{ ...task, done: true }], true).includes("VALARM"));
assert(!calendar([task], "space", new Date(now), true).includes("VALARM"));

function runner(channel) {
  let time = now,
    quiet = false,
    count = 0,
    result = "ok",
    report = { at: time, changes: [] },
    triggers = [];
  const props = new Map([
    ["ASPIRA_CHAT_ID", "456"],
    ["ASPIRA_BOT_TOKEN", "123:fake"],
  ]);
  const store = {
    getProperty: (k) => props.get(k),
    setProperty: (k, v) => props.set(k, v),
    deleteProperty: (k) => props.delete(k),
  };
  const response = (data) => ({
    getResponseCode: () => 200,
    getContentText: () => JSON.stringify(data),
  });
  const env = {
    config: {
      quiet: { ...q, enabled: true },
      zone: "Asia/Kolkata",
      words: ["cloud"],
      city: "kolkata",
      types: ["New listing"],
    },
    Date: class extends Date {
      static now() {
        return time;
      }
    },
    Utilities: { formatDate: () => (quiet ? "23:30" : "10:00") },
    LockService: {
      getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }),
    },
    PropertiesService: { getScriptProperties: () => store },
    Session: { getEffectiveUser: () => ({ getEmail: () => "me@example.org" }) },
    MailApp: {
      getRemainingDailyQuota: () => (result === "quota" ? 0 : 1),
      sendEmail(to, subject, text) {
        assert.equal(to, "me@example.org");
        assert(!text.includes("cloud"));
        count++;
      },
    },
    ScriptApp: {
      getProjectTriggers: () => triggers,
      deleteTrigger: (x) => (triggers = triggers.filter((t) => x !== t)),
      newTrigger: (n) => ({
        timeBased: () => ({
          everyHours: () => ({
            create: () => triggers.push({ getHandlerFunction: () => n }),
          }),
        }),
      }),
    },
    UrlFetchApp: {
      fetch(url, opt) {
        assert.equal(opt.followRedirects, false);
        if (url === "https://aspira-eta.vercel.app/api/v1/updates")
          return response(report);
        if (url.endsWith("/getChat"))
          return response({ ok: true, result: { type: "private", id: 456 } });
        assert(url.endsWith("/sendMessage"));
        const payload = JSON.parse(opt.payload);
        assert.equal(payload.chat_id, "456");
        assert.equal(payload.allow_paid_broadcast, false);
        assert(!payload.text.includes("cloud"));
        count++;
        if (result === "timeout") throw Error();
        if (result === "retry")
          return response({
            ok: false,
            error_code: 429,
            parameters: { retry_after: 30 },
          });
        return response({ ok: true });
      },
    },
  };
  vm.createContext(env);
  vm.runInContext(
    ["monitor", channel]
      .map((name) => readFileSync("notify/" + name + ".gs", "utf8"))
      .join("\n"),
    env,
  );
  env.installAlerts();
  env.installAlerts();
  assert.equal(triggers.length, 1);
  env.checkAlerts();
  assert.equal(count, 0);
  time += 60000;
  report.at = time;
  const item = {
    at: time,
    city: "KOLKATA",
    title: "cloud event",
    kind: "New listing",
    end: time + 86400000,
  };
  report.changes = [
    { ...item, title: "Other topic" },
    { ...item, city: "Delhi" },
  ];
  env.checkAlerts();
  assert.equal(count, 0);
  report.changes = [item];
  quiet = true;
  env.checkAlerts();
  assert.equal(count, 0);
  quiet = false;
  env.checkAlerts();
  env.checkAlerts();
  assert.equal(count, 1);
  time += 3600000;
  item.at = time;
  report.at = time;
  result = channel === "telegram" ? "retry" : "quota";
  assert.throws(() => env.checkAlerts(), /retry/);
  const n = count;
  env.checkAlerts();
  assert.equal(count, n);
  time += 3600000;
  result = "ok";
  env.checkAlerts();
  assert.equal(count, n + 1);
  if (channel === "telegram") {
    time += 60000;
    item.at = time;
    result = "timeout";
    assert.throws(() => env.checkAlerts(), /uncertain/);
    assert.throws(() => env.checkAlerts(), /Inspect/);
    assert.equal(count, n + 2);
  }
  env.stopAlerts();
  env.checkAlerts();
  assert.equal(triggers.length, 0);
}
runner("telegram");
runner("email");
console.log(
  "Task, missed session, deadline, calendar alarms and private script simulations passed",
);
