import assert from "node:assert/strict";
import { weekOf, streaks, summary } from "./src/progress.ts";
import { sample } from "./src/plan.ts";
const tasks = sample("2027-01-01").map((t, i) => ({ ...t, done: i < 4 }));
const prior = JSON.stringify(tasks);
const week = weekOf(tasks, "2027-01-03");
assert.equal(week.start, "2026-12-28");
assert.equal(week.end, "2027-01-03");
assert.equal(week.percent, 67);
assert.equal(week.days[4].done, 4);
assert.equal(week.completed, 30 + 60 + 75 + 45);
assert.equal(week.previous.percent, null);
assert.equal(
  week.kinds.reduce((n, k) => n + k.count, 0),
  6,
);
assert(summary(week).includes("4 of 6"));
assert.equal(JSON.stringify(tasks), prior);
const empty = weekOf(tasks, "2027-01-04");
assert.equal(empty.percent, null);
assert.equal(empty.previous.percent, 67);
assert.equal(weekOf([], "2028-02-29").days[1].date, "2028-02-29");
const dates = [
  "2026-12-30",
  "2026-12-31",
  "2027-01-01",
  "2027-01-01",
  "2027-01-03",
  "2027-01-06",
].map((date, i) => ({ ...tasks[0], id: String(i), date }));
assert.deepEqual(streaks(dates, "2027-01-02"), {
  best: 3,
  current: 3,
  active: 3,
});
assert.deepEqual(streaks(dates, "2027-01-03"), {
  best: 3,
  current: 1,
  active: 4,
});
assert.deepEqual(streaks(dates, "2027-01-05"), {
  best: 3,
  current: 0,
  active: 4,
});
assert.deepEqual(streaks([], "2027-01-01"), { best: 0, current: 0, active: 0 });
console.log(
  "Weekly totals, previous week, leap day, year boundary, streak gaps and future exclusion passed",
);
