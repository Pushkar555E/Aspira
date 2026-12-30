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
