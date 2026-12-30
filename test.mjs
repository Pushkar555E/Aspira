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

import {archive, defaults, parseBackup, validPlan} from "./src/storage.ts";
const original={rev:7,tasks,previous:result.tasks};
const current=archive(defaults[1],original);
const parse=value=>parseBackup(JSON.stringify(value));
assert.deepEqual(parse(current),{profile:defaults[1],plan:original});
assert.deepEqual(parse({space:"personal",plan:{tasks}}).plan,{rev:0,tasks});
assert.throws(()=>parse({...current,version:4}));
assert.throws(()=>parse({...current,space:"unknown"}));
assert.throws(()=>parse({...current,plan:{...original,previous:[{}]}}));
assert.equal(validPlan({...original,tasks:[a,a]}),false);
for(const invalid of [{date:"2027-02-29"},{end:1440},{start:10.1},{done:1},{kind:"invalid"},{title:" "}]) {
  assert.equal(validPlan({...original,tasks:[{...a,...invalid}]}),false);
}
console.log("Storage validation checks passed");
