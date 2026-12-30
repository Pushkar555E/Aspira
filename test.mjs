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
assert.throws(() => parse({ ...current, version: 6 }));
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
