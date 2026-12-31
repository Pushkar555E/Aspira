import assert from "node:assert/strict";
import { sample, propose, conflicts, change } from "./src/plan.ts";
const tasks = sample("2027-01-08"),
  [[a, b]] = conflicts(tasks);
assert.equal(conflicts(tasks).length, 1);
const moved = propose(tasks, a, b);
assert.equal(moved.start, 1200);
assert.equal(moved.end, 1260);
assert.equal(propose(tasks, b, a), null);
assert.equal(
  propose([...tasks, { ...b, id: "busy", start: 1200, end: 1320 }], a, b),
  null,
);
assert.equal(conflicts([a, { ...b, start: a.end, end: 1260 }]).length, 0);
const result = change(
  { tasks, rev: 0 },
  0,
  tasks.map((t) => (t === a ? moved : t)),
);
assert.throws(() => change(result, 0, tasks));
assert.equal(conflicts(result.tasks).length, 0);
assert.deepEqual(change(result, 1, result.previous).tasks, tasks);
console.log("Planner checks passed");

import { archive, defaults, parseBackup, validPlan } from "./src/storage.ts";
const original = { rev: 7, tasks, previous: result.tasks };
const current = archive(defaults[1], original);
const parse = (value) => parseBackup(JSON.stringify(value));
assert.deepEqual(parse(current), { profile: defaults[1], plan: original });
assert.deepEqual(parse({ space: "personal", plan: { tasks } }).plan, {
  rev: 0,
  tasks,
});
assert.throws(() => parse({ ...current, version: 11 }));
assert.throws(() => parse({ ...current, space: "unknown" }));
assert.throws(() =>
  parse({ ...current, plan: { ...original, previous: [{}] } }),
);
assert.equal(validPlan({ ...original, tasks: [a, a] }), false);
for (const invalid of [
  { date: "2027-02-29" },
  { end: 1440 },
  { start: 10.1 },
  { done: 1 },
  { kind: "invalid" },
  { title: " " },
]) {
  assert.equal(
    validPlan({ ...original, tasks: [{ ...a, ...invalid }] }),
    false,
  );
}
console.log("Storage validation checks passed");

import { base, catchUp, acyclic, workload, ordered } from "./src/plan.ts";
const day = "2027-01-09",
  now = { day, minute: 450 };
const first = { ...a, id: "first", start: 600, end: 660 },
  second = { ...first, id: "second", after: "first", due: day };
const fixed = { ...first, id: "fixed", locked: true },
  complete = { ...first, id: "done", done: true };
const occupied = {
  ...first,
  id: "occupied",
  date: day,
  start: 480,
  end: 510,
  locked: true,
};
const missedPlan = {
  rev: 2,
  tasks: [second, first, fixed, complete, occupied],
};
const retry = catchUp(missedPlan, day, now);
assert.deepEqual(
  retry.moves.map((m) => [m.to.id, m.to.start]),
  [
    ["first", 510],
    ["second", 570],
  ],
);
assert.equal(retry.skipped[0].task.id, "fixed");
assert.equal(
  retry.tasks.find((t) => t.id === "done"),
  complete,
);
assert.equal(workload(retry.tasks, day), 150);
assert(!ordered({ ...first, start: 700, end: 730 }, [second]));
assert(!acyclic([{ ...first, after: "second" }, second]));
assert(!validPlan({ rev: 0, tasks: [second] }));
assert.equal(
  catchUp({ ...missedPlan, settings: { ...base, limit: 120 } }, day, now).moves
    .length,
  0,
);
assert.equal(
  catchUp({ rev: 0, tasks: [{ ...first, due: first.date }] }, day, now).moves
    .length,
  0,
);
assert.equal(
  catchUp({ rev: 0, tasks: [first] }, day, { day, minute: 601 }).moves[0].to
    .start,
  615,
);
assert.equal(
  catchUp(
    { rev: 0, tasks: [first, occupied], settings: { ...base, limit: 60 } },
    day,
    now,
  ).skipped[0].reason,
  "30 min over capacity",
);
const goal = { id: "a", title: "Study", milestones: ["A"], due: day };
const settings = { ...base, goals: [goal] };
const withGoal = change(
  missedPlan,
  2,
  [{ ...first, goal: "a", milestone: "A" }],
  settings,
);
assert(validPlan(withGoal));
assert(!validPlan({ ...withGoal, settings: base }));
assert.deepEqual(parse(archive(defaults[1], withGoal)).plan, withGoal);
assert.deepEqual(parse({ ...current, version: 3 }).plan, original);
const undone = change(withGoal, 3, withGoal.previous);
assert.deepEqual(undone.tasks, missedPlan.tasks);
assert.deepEqual(undone.settings, base);
console.log(
  "Goals, prerequisites, deadlines, capacity, missed sessions and undo passed",
);
assert.equal(propose(tasks, a, b, { ...base, limit: 60 }), null);

import { schedule, materialize, monday } from "./src/semester.ts";
import { calendar } from "./src/calendar.ts";
const semester = {
  title: "Algorithms",
  first: "2027-02-01",
  exam: "2027-02-06",
  days: [1, 2, 3, 4, 5],
  ordered: true,
  reserve: 120,
  topics: Array.from({ length: 10 }, (_, i) => ({
    title: "Topic " + i,
    minutes: 48,
  })),
};
const startClock = { day: "2027-01-30", minute: 600 };
const emptyTerm = { rev: 4, tasks: [], settings: { ...base, limit: 120 } };
const scheduled = schedule(emptyTerm, semester, startClock);
assert.equal(scheduled.available, 600);
assert.equal(scheduled.shortfall, 0);
assert.equal(scheduled.blocks.at(-1).date, "2027-02-05");
assert.equal(scheduled.blocks.at(-1).topic, -1);
let serial = 0;
const added = materialize(emptyTerm, semester, scheduled, () =>
  String(++serial),
);
assert(validPlan({ ...added, rev: 5 }));
assert.equal(conflicts(added.tasks).length, 0);
assert.equal(
  new Set(
    added.tasks.filter((t) => t.title.startsWith("Topic")).map((t) => t.title),
  ).size,
  10,
);
assert(added.tasks.slice(1).every((t, i) => t.after === added.tasks[i].id));
const locked = {
  ...a,
  date: semester.first,
  locked: true,
  start: 480,
  end: 540,
};
const busy = schedule({ ...emptyTerm, tasks: [locked] }, semester, startClock);
assert.equal(busy.blocks[0].start, 540);
assert.equal(busy.shortfall, 60);
assert.throws(() =>
  materialize(emptyTerm, semester, busy, () => String(++serial)),
);
const short = schedule(
  emptyTerm,
  {
    ...semester,
    exam: "2027-02-02",
    reserve: 60,
    topics: [{ title: "Queues", minutes: 90 }],
  },
  startClock,
);
assert.equal(short.shortfall, 30);
assert.equal(short.pending[0], 30);
assert.throws(() =>
  schedule(emptyTerm, { ...semester, topics: [] }, startClock),
);
assert.throws(() =>
  materialize({ ...emptyTerm, rev: 8 }, semester, scheduled, () =>
    String(++serial),
  ),
);
assert.equal(monday("2027-02-07"), "2027-02-01");
const ics = calendar(
  [{ ...a, title: "A,B;\nBEGIN:VEVENT" + "অ".repeat(50) }],
  "demo",
  new Date(0),
);
assert(ics.includes("SUMMARY:A\\,B\\;\\nBEGIN:VEVENT"));
assert(ics.split("\r\n").every((l) => Buffer.byteLength(l) <= 75));
assert.equal(ics.split("\r\nBEGIN:VEVENT\r\n").length, 2);
assert.deepEqual(parse({ ...current, version: 4 }).plan, original);
console.log("Semester scheduling, revision, shortfall and ICS checks passed");

assert.equal(
  schedule(emptyTerm, { ...semester, daily: 90 }, startClock).shortfall,
  150,
);

import {
  respond,
  defaults as assistantDefaults,
  reminderAt,
} from "./src/assistant.ts";
const assistantDay = "2027-01-08",
  assistantClock = { day: assistantDay, minute: 420 };
const samplePlan = { rev: 2, tasks };
const prompt = (text, p = samplePlan, mode = "Study") =>
  respond(text, mode, p, assistantDay, assistantClock, "new");
assert.equal(prompt("Show my day").items.length, 6);
assert.equal(prompt("What's next?").items.length, 1);
assert.equal(prompt("Find Queues").items.length, 1);
assert.equal(prompt("Check conflicts").items.length, 1);
assert.equal(
  prompt("Move Queues to 8 PM").next.find((t) => t.id === a.id).start,
  1200,
);
assert(!prompt("Move Queues to 6:30 PM").next);
assert(!prompt("Move Kolkata Cloud Meetup to 9 PM").next);
assert(!prompt("Move Queues to 29:00").next);
assert(!prompt("Move Queues to 2027-02-30 at 08:00").next);
assert(!prompt("Add Study tomorrow at 9 AM for 0 minutes").next);
assert.equal(
  prompt("Add Reading tomorrow at 9 AM for 45 minutes").next.at(-1).end,
  585,
);
assert(prompt("Complete Queues").next.find((t) => t.id === a.id).done);
assert(!prompt("Reopen Plan the day").next[0].done);
assert(
  !prompt("Complete Queues", {
    ...samplePlan,
    tasks: [a, { ...a, id: "second" }],
  }).next,
);
assert(
  !prompt("Complete Queues", {
    ...samplePlan,
    tasks: [{ ...a, after: b.id }, b],
  }).next,
);
const reminder = prompt("Remind me about Queues 15 minutes before").next.find(
  (t) => t.id === a.id,
);
assert.equal(reminderAt(reminder).getHours(), 17);
assert.equal(reminderAt(reminder).getMinutes(), 45);
assert.equal(reminderAt({ ...reminder, done: true }), undefined);
assert.equal(
  prompt("Remove reminder for Queues", { rev: 1, tasks: [reminder] }).next[0]
    .remind,
  undefined,
);
assert(!prompt("Register me for the meetup").next);
assert(!prompt("Complete Queues", samplePlan, "Discover").next);
assert.equal(prompt("Show events", samplePlan, "Discover").items.length, 1);
const pref = prompt("I prefer events about robotics");
assert(!pref.auto && pref.preference.interest === "robotics");
const withPrefs = {
  ...samplePlan,
  settings: { ...base, assistant: pref.preference },
};
assert.equal(prompt("Show events", withPrefs, "Discover").items.length, 0);
assert.equal(prompt("Show events", samplePlan, "Discover").items.length, 1);
const assistantSettings = (patch) => ({
  ...withPrefs,
  settings: { ...base, assistant: { ...assistantDefaults, ...patch } },
});
assert(
  prompt(
    "I prefer 25 minute sessions",
    assistantSettings({ policy: "Automatic" }),
  ).auto,
);
assert(
  !prompt("I prefer 25 minute sessions", assistantSettings({ paused: true }))
    .preference,
);
assert(
  !prompt(
    "I prefer 25 minute sessions",
    assistantSettings({ policy: "Manual" }),
  ).preference,
);
assert(!validPlan(assistantSettings({ minutes: 999 })));
assert(!validPlan({ ...samplePlan, tasks: [{ ...a, remind: -1 }] }));
assert.deepEqual(parse({ ...current, version: 5 }).plan, original);
assert.deepEqual(parse(archive(defaults[1], withPrefs)).plan, withPrefs);
const briefPlan = {
  rev: 1,
  tasks: [
    tasks[0],
    { ...a, start: 540, end: 570 },
    { ...a, id: "later", start: 600, end: 645 },
  ],
};
const brief = prompt("I have 30 minutes today", briefPlan);
assert.deepEqual(brief.next.slice(0, 2), briefPlan.tasks.slice(0, 2));
assert.equal(brief.next[2].date, "2027-01-09");
assert.equal(brief.next[2].end - brief.next[2].start, 45);
assert(
  !prompt("I have 30 minutes today", {
    ...briefPlan,
    tasks: [...briefPlan.tasks, b],
  }).next,
);
assert(
  !prompt("I have 30 minutes today", {
    ...briefPlan,
    tasks: briefPlan.tasks.map((t) => ({ ...t, due: assistantDay })),
  }).next,
);
console.log(
  "Offline commands, memory, reminders, shorter day and negative cases passed",
);

assert.deepEqual(parse({ ...current, version: 5 }).plan, original);
assert(
  prompt("Please mark Queues as done").next.find((t) => t.id === a.id).done,
);
assert.equal(prompt("What do I have today?").items.length, 6);
assert.equal(
  prompt("I only have 30 mins today", briefPlan).next[2].date,
  "2027-01-09",
);
assert.equal(
  prompt("I prefer 30 minute sessions", assistantSettings({ paused: true }))
    .auto,
  undefined,
);

import {
  advance,
  canonical,
  examples,
  current as registration,
  observe,
  expired,
  statusLabel,
  stale,
  identity,
  interval,
  validCatalogue,
  match,
  notices,
  eventBlock,
  localInstant,
} from "./src/discovery.ts";
const seen = localInstant("2027-01-01", 600);
const catalog = examples("2027-01-01", seen);
const [announced, alreadyOpen, unknownFee, paid, past] = catalog;
assert(validCatalogue(catalog));
assert.equal(statusLabel(alreadyOpen, seen), "Open when first checked");
assert.equal(notices(catalog, seen).length, 0);
assert(expired(past, seen));
assert.equal(statusLabel(past, seen), "Expired");
assert.equal(announced.evidence.Merchandise.value, "Historical");
assert(match(announced, "kolkata", true, "Cloud").eligible);
assert(match(announced, "kolkata", true, "Cloud").preferred);
assert(!match(unknownFee, "kolkata", true, "").eligible);
assert(match(unknownFee, "kolkata", true, "").review);
assert(!match(paid, "", true, "").eligible);
assert(!match(paid, "", true, "").review);
assert(!match(announced, "Delhi", true, "").eligible);
const opened = advance(announced, seen + 1);
const unchanged = advance(opened, seen + 2);
assert.equal(
  notices([observe(unchanged, "Open", seen + 3)], seen + 4).length,
  1,
);
assert.equal(
  notices([observe({ ...announced, watch: false }, "Open", seen + 1)], seen + 1)
    .length,
  0,
);
assert.equal(
  notices(
    [observe({ ...announced, deadline: seen }, "Open", seen + 1)],
    seen + 1,
  ).length,
  0,
);
const timeout = advance(unchanged, seen + 3);
assert.equal(registration(timeout), "Open");
assert.equal(timeout.lastOK, unchanged.lastOK);
assert(!stale(timeout, seen + 4));
const offline = advance(timeout, seen + 4);
assert(stale(offline, seen + 4));
assert(stale(unchanged, unchanged.lastOK + 2 * interval));
assert.deepEqual(offline.history, unchanged.history);
assert.equal(offline.evidence, unchanged.evidence);
const closed = advance(offline, seen + 5),
  reopened = advance(closed, seen + 6);
assert.equal(registration(closed), "Closed");
assert(!stale(reopened, seen + 6));
assert.equal(notices([reopened], seen + 7).length, 2);
assert.equal(
  notices([reopened], localInstant(reopened.date, reopened.end)).length,
  0,
);
assert.equal(
  notices([{ ...announced, reminder: true }], seen)[0].at,
  announced.deadline - 86400000,
);
assert(eventBlock(announced).locked);
assert.equal(canonical("javascript:alert(1)"), "");
assert.equal(canonical("https://example.org/a?token=example"), "");
assert.equal(
  identity(announced),
  identity({ ...announced, source: announced.source + "/" }),
);
assert(!validCatalogue([...catalog, announced]));
assert(!validCatalogue([{ ...announced, source: "data:text/plain,abc" }]));
assert(!validCatalogue([{ ...announced, evidence: {} }]));
assert(!validCatalogue([{ ...announced, history: [] }]));
assert(
  !validCatalogue([
    { ...announced, history: [{ ...announced.history[0], notice: true }] },
  ]),
);
const trackedPlan = {
  ...original,
  settings: { ...base, listings: [reopened] },
};
assert.deepEqual(parse(archive(defaults[1], trackedPlan)).plan, trackedPlan);
assert.deepEqual(parse({ ...current, version: 6 }).plan, original);
console.log(
  "Discovery baseline, evidence, filters, expiry, timeouts, reopening and backup passed",
);

import { approved, refresh } from "./src/organizer.ts";
assert.equal(
  notices(
    [observe(observe(opened, "Unknown", seen + 2), "Open", seen + 3)],
    seen + 4,
  ).length,
  1,
);
const manual = { ...announced, sample: false };
const checkClock = () => seen + interval;
let calls = 0;
const fakeRequest = async (url, opts) => {
  calls++;
  assert.equal(url, "https://example.org/feed");
  assert.equal(opts.credentials, "omit");
  assert.equal(opts.redirect, "error");
  return Response.json({
    state: "Open",
    facts: {
      Fee: "Free",
      Eligibility: "Everyone",
      Certificate: "Unknown",
      Food: "Unknown",
      Merchandise: "Unknown",
    },
  });
};
assert.equal(await refresh(manual, checkClock, fakeRequest), manual);
assert.equal(calls, 0);
approved.push({
  source: manual.source,
  edition: manual.edition,
  endpoint: "https://example.org/feed",
});
assert.equal(await refresh(manual, () => seen, fakeRequest), manual);
assert.equal(
  registration(await refresh(manual, checkClock, fakeRequest)),
  "Open",
);
assert.equal(calls, 1);
assert(
  (
    await refresh(
      manual,
      checkClock,
      async () => new Response(null, { status: 403 }),
    )
  ).suspended,
);
assert(
  (
    await refresh(
      manual,
      checkClock,
      async () => new Response(null, { status: 429 }),
    )
  ).retry > checkClock(),
);
assert.equal(
  (
    await refresh(manual, checkClock, async () =>
      Response.json({ state: "Open" }),
    )
  ).lastOK,
  seen,
);
approved.pop();
console.log("Approved feed, access limits and incomplete observations passed");
import {
  availableAt,
  receipt,
  validAlerts,
  canAttempt,
  pilotText,
  lifetime,
} from "./src/alerts.ts";
import { deliver } from "./pilot.mjs";
import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  unlinkSync,
  rmdirSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const quiet = { enabled: true, start: "22:00", end: "07:00" };
const night = localInstant("2027-01-01", 1380),
  morning = localInstant("2027-01-02", 420);
assert.equal(availableAt(quiet, night), morning);
assert.equal(availableAt(quiet, morning - 1), morning);
assert.equal(availableAt(quiet, morning), morning);
assert.equal(
  availableAt({ ...quiet, start: "09:00", end: "11:00" }, seen),
  seen + 3600000,
);
assert.equal(availableAt({ ...quiet, enabled: false }, night), night);
assert(!validAlerts({ quiet: { ...quiet, start: "24:00" } }));
const failedTest = receipt("failed", seen);
assert(!canAttempt(failedTest, quiet, seen + 29999));
assert(canAttempt(failedTest, quiet, seen + 30000));
assert.equal(receipt("failed", seen + 30000, failedTest).retryAt, seen + 90000);
const alertsPlan = {
  ...trackedPlan,
  settings: { ...trackedPlan.settings, alerts: { quiet, test: failedTest } },
};
assert.deepEqual(parse(archive(defaults[1], alertsPlan)).plan, alertsPlan);
assert.deepEqual(
  parse({ ...archive(defaults[1], trackedPlan), version: 7 }).plan,
  trackedPlan,
);
assert(
  !validPlan({
    ...alertsPlan,
    settings: {
      ...alertsPlan.settings,
      alerts: { quiet, test: { ...failedTest, result: "invalid" } },
    },
  }),
);
const dir = mkdtempSync(join(tmpdir(), "aspira-test-"));
try {
  let at = seen,
    total = 0;
  const ticket = {
    quiet,
    id: "b".repeat(64),
    zone: "Test",
    issued: seen,
    expires: seen + lifetime,
  };
  const args = {
    ticket,
    dir,
    chat: "12345",
    token: "1:fixture",
    zone: "Test",
    clock: () => at,
    request: async (url, options) => {
      total++;
      assert.deepEqual(JSON.parse(options.body), {
        chat_id: "12345",
        text: pilotText,
        allow_paid_broadcast: false,
        protect_content: true,
      });
      return total === 1
        ? Response.json(
            { ok: false, parameters: { retry_after: 60 } },
            { status: 429 },
          )
        : Response.json({ ok: true });
    },
  };
  await Promise.all([deliver(args), deliver(args)]);
  assert.equal(total, 1);
  at += 59999;
  assert.match(await deliver(args), /Retry after/);
  assert.equal(total, 1);
  at++;
  await deliver(args);
  await deliver(args);
  assert.equal(total, 2);
  const timed = {
    ...args,
    ticket: { ...ticket, id: "c".repeat(64) },
    request: async () => {
      total++;
      throw Error();
    },
  };
  assert.match(await deliver(timed), /uncertain/);
  await deliver(timed);
  assert.equal(total, 3);
  at = ticket.expires;
  await assert.rejects(deliver(args));
  at = night;
  assert.match(
    await deliver({
      ...args,
      ticket: { ...ticket, issued: night, expires: night + lifetime },
    }),
    /Quiet hours/,
  );
  assert.equal(total, 3);
  for (const file of readdirSync(dir))
    assert(!readFileSync(join(dir, file), "utf8").includes("fixture"));
} finally {
  for (const file of readdirSync(dir)) unlinkSync(join(dir, file));
  rmdirSync(dir);
}
console.log(
  "Quiet hours, backup, transient retry, uncertain result, expiry and duplicate protection passed",
);
import { initialModules, enabled, validModules } from "./src/modules.ts";
import { preview as importPreview, parseText } from "./src/imports.ts";
const disabledModules = { ...initialModules, Discover: false };
const modulePlan = {
  ...alertsPlan,
  settings: { ...alertsPlan.settings, modules: disabledModules },
};
assert(!enabled(disabledModules, "Discover"));
assert(enabled(disabledModules, "Calendar"));
assert(!validModules({ ...disabledModules, Study: "no" }));
assert.match(
  respond(
    "Show events",
    "Discover",
    modulePlan,
    assistantDay,
    assistantClock,
    "id",
  ).text,
  /module is off/,
);
assert.deepEqual(parse(archive(defaults[1], modulePlan)).plan, modulePlan);
assert.deepEqual(
  parse({ ...archive(defaults[1], alertsPlan), version: 8 }).plan,
  alertsPlan,
);
const sampleCsv =
  'title,date,start,end,extra\r\n"Reading, part 1",2027-05-17,10:00,11:00,test\r\n"Reading, part 1",2027-05-17,10:00,11:00,test\r\nBad,2027-02-29,12:00,13:00,omit';
const parsedCsv = parseText("csv", sampleCsv);
const batch = await importPreview(parsedCsv, []);
assert.equal(batch.items.length, 1);
assert.equal(batch.duplicates, 1);
assert.equal(batch.invalid, 1);
assert.deepEqual(batch.ignored, ["extra"]);
const incoming = batch.items[0].task;
assert.equal((await importPreview(parsedCsv, [incoming])).duplicates, 2);
assert(
  (
    await importPreview(parsedCsv, [
      { ...incoming, id: "other", title: "Conflict" },
    ])
  ).items[0].overlap,
);
assert.throws(() => parseText("csv", 'title,date,start,end\n"unterminated'));
assert.throws(() => parseText("json", '{"messages":[{}]}'));
const checklist = "- [x] 2027-05-17 09:00-10:00 Homework";
assert(
  (await importPreview(parseText("md", checklist), [])).items[0].task.done,
);
assert.equal(
  parseText("json", JSON.stringify({ messages: [{ text: checklist }] })).rows
    .length,
  1,
);
const localIcs = calendar([incoming], "demo", new Date(seen));
assert.equal(
  (await importPreview(parseText("ics", localIcs), [incoming])).duplicates,
  1,
);
const importedEvent = (await importPreview(parseText("ics", localIcs), []))
  .items[0].task;
assert.equal(
  (
    await importPreview(
      parseText("ics", localIcs.replace("Reading", "Changed")),
      [importedEvent],
    )
  ).changed,
  1,
);
assert.equal(
  parseText(
    "ics",
    localIcs.replace("BEGIN:VEVENT", "BEGIN:VEVENT\r\nRRULE:FREQ=WEEKLY"),
  ).invalid,
  1,
);
console.log(
  "Module policies, v8 upgrade, CSV, chat, Markdown, ICS, overlaps and deduplication passed",
);
await assert.rejects(
  importPreview(parsedCsv, [], () => false),
  /cancelled/,
);
assert.throws(
  () =>
    parseText(
      "ics",
      localIcs.replace("VERSION:2.0", "VERSION:2.0\r\nMETHOD:CANCEL"),
    ),
  /cancellations/,
);
import { validLearner, duringClass, personal, reasons } from "./src/learner.ts";
const learner = {
  name: "Demo",
  weak: "Maths, Networks",
  city: "Kolkata",
  budget: 0,
  interests: "cloud, frontend",
  perks: ["Food", "Merchandise"],
  classes: [{ days: [5], start: "08:00", end: "16:00" }],
  paused: false,
};
const learnerPlan = { rev: 0, settings: { ...base, learner }, tasks: [] };
assert(validLearner(learner));
for (const invalid of [
  { budget: -1 },
  { budget: 1.4 },
  { classes: [{ days: [], start: "10:00", end: "16:00" }] },
  { classes: [{ days: [0], start: "11:00", end: "10:00" }] },
  { perks: ["invented"] },
  { interests: 42 },
  { name: "" },
  { accessKey: "invalid" },
])
  assert(!validLearner({ ...learner, ...invalid }));
assert.deepEqual(parse(archive(defaults[1], learnerPlan)).plan, learnerPlan);
assert.deepEqual(
  parse({ ...archive(defaults[1], modulePlan), version: 9 }).plan,
  modulePlan,
);
assert(
  !validPlan({
    ...learnerPlan,
    previous: [],
    previousSettings: { ...base, learner: { ...learner, paused: 1 } },
  }),
);
const classBlock = { date: assistantDay, start: 540, end: 600 };
assert(duringClass(learnerPlan.settings, classBlock));
assert(
  !duringClass(learnerPlan.settings, { ...classBlock, date: "2027-01-09" }),
);
assert(
  !duringClass(learnerPlan.settings, { ...classBlock, start: 960, end: 990 }),
);
assert(!personal({ ...base, learner: { ...learner, paused: true } }));
const focus = respond(
  "Plan my focus",
  "Study",
  learnerPlan,
  assistantDay,
  assistantClock,
  "math",
);
assert.equal(focus.next[0].start, 960);
assert.equal(focus.next[0].title, "Maths");
assert(
  !respond(
    "Add Study today at 9 AM",
    "Study",
    learnerPlan,
    assistantDay,
    assistantClock,
    "other",
  ).next,
);
assert.equal(
  schedule(
    learnerPlan,
    {
      title: "Class",
      first: assistantDay,
      exam: "2027-01-09",
      days: [5],
      topics: [{ title: "Review", minutes: 45 }],
      reserve: 0,
      ordered: false,
    },
    assistantClock,
  ).blocks[0].start,
  960,
);
assert.equal(
  propose(tasks, a, b, {
    ...base,
    learner: {
      ...learner,
      classes: [{ days: [5], start: "20:00", end: "22:00" }],
    },
  }),
  null,
);
assert.deepEqual(reasons(announced, learner), [
  "Title · cloud",
  "Food offered",
]);
assert.deepEqual(reasons(announced, { ...learner, avoid: "builders" }), []);
assert.deepEqual(reasons(announced, { ...learner, paused: true }), []);
console.log(
  "Profile validation, class boundaries, personal focus, perks, pause and v9 restore passed",
);

import { parseSuggestion, allowedContext } from "./src/localAI.ts";
import { focusSlot } from "./src/assistant.ts";
const proposal13 = { reply: "Start small", topic: "Maths", minutes: 20 };
const check13 = (values, mode = "Study") =>
  parseSuggestion(JSON.stringify({ ...proposal13, ...values }), mode);
assert.deepEqual(check13({}), proposal13);
for (const invalid of [
  { minutes: -30 },
  { minutes: 241 },
  { minutes: "20" },
  { minutes: 1.1 },
  { topic: " " },
  { topic: "x\nY" },
  { topic: "A".repeat(101) },
  { reply: "" },
  { action: "delete" },
  { minutes: 0 },
])
  assert.throws(() => check13(invalid));
assert.throws(() => check13({}, "Discover"));
assert.throws(() => parseSuggestion("not json", "Study"));
assert.equal(check13({ topic: "", minutes: 0 }, "Discover").minutes, 0);
const private13 = {
  name: "Private",
  weak: "Maths",
  city: "Sample",
  perks: [],
  classes: [],
  paused: false,
};
assert.equal(
  allowedContext("Study", { learner: private13 }),
  '{"subjects":"Maths"}',
);
assert.equal(
  allowedContext("Discover", { learner: private13 }),
  '{"city":"Sample"}',
);
assert.equal(
  allowedContext("Study", { learner: { ...private13, paused: true } }),
  "",
);
assert.equal(
  focusSlot(
    {
      tasks: [],
      rev: 0,
      settings: { modules: { Study: false, Assistant: true } },
    },
    { day: "2027-01-08", minute: 300 },
    "id",
    "Maths",
    20,
    "test",
  ).next,
  undefined,
);
console.log(
  "Local AI schema, module boundaries, privacy and paused context passed",
);

import { pagesForOCR, linesFromScan, estimate } from "./src/syllabus.ts";
assert.deepEqual(pagesForOCR("3, 1, 1", 3), [1, 3]);
for (const invalid of [
  "",
  "0",
  "2.1",
  "-1",
  "4,101",
  "1,2,3,4,5,6",
  "1,",
  "2e1",
])
  assert.throws(() => pagesForOCR(invalid, 100));
assert.deepEqual(linesFromScan("•  Algebra\n\n▪   Induction   proofs \n |"), [
  "Algebra",
  "Induction proofs",
]);
assert.equal(estimate("Advanced Calculus", "calculus,maths").minutes, 90);
assert.equal(estimate("Introduction to Java").minutes, 30);
assert.equal(estimate("Advanced algebra (1.5 hrs)").minutes, 90);
assert.equal(estimate("Overview [20 minutes]").minutes, 20);
assert.equal(estimate("Topic 10").minutes, 45);
assert.equal(estimate("Sorting, graphs, trees").level, "Challenging");
console.log("OCR page limits, line cleanup and syllabus estimates passed");

import handler15, { cards, details } from "./api/v1/events.js";
import {
  draftPublic,
  loadPublic,
  decodeBulletin,
  updateWatches,
} from "./src/organizer.ts";
const fakeCard15 = (path) =>
  '<a class="v3-event-card" href="' +
  path +
  '"><span class="chapter-brand-block" title="KOLKATA"></span><div class="v3-event-card__title">Study Meetup</div></a>';
const card15 = cards(
  fakeCard15("/c/kolkata/study") +
    fakeCard15("//evil.example") +
    fakeCard15("/c/chapter/..") +
    fakeCard15("/c/kolkata/form?a"),
);
assert.equal(card15.length, 1);
const extract15 = (action, body = "") =>
  details(
    card15[0],
    '<time datetime="2030-01-23T15:00:00"></time><time datetime="2030-01-23T16:00:00"></time><div aria-label="Event actions">' +
      action +
      '</div><div class="v3-text-primary v3-html-content"><p>' +
      body +
      "</p></div>",
  );
const signup15 = '<a href="/c/kolkata/study/rsvp" class="btn">Register</a>';
assert.equal(extract15(signup15 + "Sold out").state, "Unknown");
assert.equal(extract15("Join waitlist").state, "Waitlisted");
assert.equal(extract15("Registration closed").state, "Closed");
assert.equal(extract15("Coming soon").state, "Announced");
assert.equal(extract15("<a href='/login'>Register</a>").state, "Unknown");
assert.deepEqual(
  extract15(
    signup15,
    "Free software. Last year we offered swag. No food provided.",
  ).facts,
  {},
);
const open15 = extract15(
  signup15,
  "Free entry. Lunch provided. Swag included. Certificates provided. Open to everyone.",
);
assert.equal(open15.state, "Open");
assert.deepEqual(open15.facts, {
  Fee: "Free",
  Food: "Offered",
  Merchandise: "Offered",
  Certificate: "Offered",
  Eligibility: "Everyone",
});
const time15 = Date.parse("2030-01-01T10:00Z");
const shot15 = (n, state = "Open") => ({
  partial: false,
  checked: time15 + n * interval,
  events: [{ ...open15, state }],
});
const watch15 = draftPublic({ ...open15, state: "Announced" }, time15, "unit");
assert.equal(notices([draftPublic(open15, time15, "first")], time15).length, 0);
let records15 = [watch15, manual];
for (const [i, state] of [
  "Open",
  "Open",
  "Unknown",
  "Closed",
  "Open",
].entries())
  records15 = updateWatches(
    records15,
    shot15(i + 1, state),
    time15 + (i + 1) * interval,
  );
assert.equal(records15[1], manual);
assert.equal(notices([records15[0]], time15 + 6 * interval).length, 2);
assert.equal(
  updateWatches(records15, undefined, time15 + 7 * interval)[0].failures,
  1,
);
assert.equal(
  updateWatches([{ ...watch15, watch: false }], shot15(1), time15 + interval)[0]
    .history.length,
  1,
);
assert.throws(() => decodeBulletin(shot15(1), time15 + 4 * interval));
assert.throws(() =>
  decodeBulletin(
    {
      ...shot15(1),
      events: [{ ...open15, source: "https://example.org/c/x/y" }],
    },
    time15 + interval,
  ),
);
assert.deepEqual(
  await loadPublic(
    () => time15,
    new AbortController().signal,
    async (u, o) => {
      assert.equal(u, "/api/v1/events");
      assert.equal(o.credentials, "omit");
      assert.equal(o.redirect, "error");
      return Response.json(shot15(0));
    },
  ),
  shot15(0),
);
await handler15(
  { url: "/api/v1/events?target=anything", method: "GET" },
  {
    status(code) {
      assert.equal(code, 400);
      return this;
    },
    json() {},
  },
);
console.log(
  "Public source boundaries, conservative benefits, refresh, failure and reopening passed",
);

const unknown15 = draftPublic(
  { ...open15, state: "Unknown" },
  time15,
  "unknown",
);
assert.equal(
  notices(
    updateWatches([unknown15], shot15(1), time15 + interval),
    time15 + interval,
  ).length,
  0,
);

import { advanceMonitor, hackathons } from "./monitor.mjs";
const t16 = Date.parse("2030-01-02T00:00Z");
const e16 = {
  name: "Public event",
  website: "https://example.org/hack",
  virtual: true,
  start: "2030-01-04T00:00Z",
  end: "2030-01-04T04:00Z",
};
const h16 = hackathons(
  [e16, e16, { ...e16, website: "javascript:example" }],
  t16,
);
assert.equal(h16.length, 1);
assert.equal(h16[0].city, "Online");
assert.equal(h16[0].state, "Unknown");
let report16;
function run16(state, n) {
  const at = t16 + n * 3600000;
  report16 = advanceMonitor(
    report16,
    {
      hack: { checked: at, events: h16 },
      foss: state ? { checked: at, events: [{ ...open15, state }] } : undefined,
    },
    at,
  );
}
run16("Open", 0);
run16("Open", 1);
run16(null, 2);
run16("Unknown", 3);
assert.equal(report16.changes.length, 0);
run16("Closed", 4);
run16("Open", 5);
run16("Open", 6);
assert.equal(report16.changes.length, 1);
run16("Open", 24);
run16("Open", 25);
assert.equal(
  report16.changes.filter((x) => x.kind === "Starts within 24 hours").length,
  1,
);
console.log(
  "Public monitor baseline, deduplication, failures, reopening and reminders passed",
);

import { rss, publicReport } from "./api/v1/updates.js";
import { matchingChanges, localListing } from "./src/bulletin.ts";
const alert16 = publicReport(report16, t16 + 25 * 3600000);
assert.equal(alert16.events.length, 1);
assert.equal(
  matchingChanges(alert16, "online", "public", t16 + 25 * 3600000).length,
  1,
);
assert.equal(
  matchingChanges(alert16, "delhi", "", t16 + 25 * 3600000).length,
  0,
);
assert.equal(
  matchingChanges(alert16, "", "", t16 + 52 * 3600000).some(
    (x) => x.name === "hack",
  ),
  false,
);
assert.equal(
  localListing(
    { ...alert16.events[0], end: alert16.events[0].end + 86400000 },
    t16,
  ),
  undefined,
);
const special16 = rss({
  ...alert16,
  changes: [{ ...alert16.changes[0], title: "A & B <script>" }],
});
assert(special16.includes("A &amp; B &lt;script&gt;"));
assert(!special16.includes("<script>"));
assert.equal(
  publicReport(
    {
      ...report16,
      changes: [{ ...report16.changes[0], source: "javascript:alert(1)" }],
    },
    t16 + 25 * 3600000,
  ).changes.length,
  0,
);
console.log("RSS escaping, source links, report filtering and expiry passed");
