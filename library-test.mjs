import assert from "node:assert/strict";
import { change, base, sample } from "./src/plan.ts";
import { archive, defaults, parseBackup, validPlan } from "./src/storage.ts";
import { newKey, unlock, snapshot, seal, unseal } from "./src/cloud.ts";
import { checklist } from "./src/share.ts";
const prior = { rev: 1, tasks: sample("2030-01-10"), settings: base };
const note = {
  id: "note",
  title: "Reading",
  body: "Private example",
  template: false,
  taskId: "4",
  checks: [{ text: "Exercise", done: false }],
  source: { name: "sample.pdf", digest: "a".repeat(64), page: 2 },
};
const withNotes = change(prior, 1, [...prior.tasks], {
  ...base,
  notes: [note],
});
assert(validPlan(withNotes));
for (const plan of [prior, withNotes])
  assert.deepEqual(
    parseBackup(JSON.stringify(archive(defaults[1], plan))).plan,
    plan,
  );
assert(!JSON.stringify(checklist(withNotes.tasks)).includes(note.body));
for (const notes of [
  [note, note],
  null,
  [{ ...note, body: "x".repeat(10001) }],
  [{ ...note, checks: [{}] }],
  [{ ...note, source: { ...note.source, page: 0 } }],
])
  assert(!validPlan({ ...withNotes, settings: { ...base, notes } }));
const empty = change(withNotes, 2, [], withNotes.settings);
assert.deepEqual(empty.settings.notes, [note]);
assert.deepEqual(change(empty, 3, empty.previous).settings.notes, [note]);
const key = await unlock(newKey()),
  encrypted = await seal(key, snapshot(withNotes));
assert(!encrypted.includes(note.body));
assert.deepEqual((await unseal(key, encrypted)).settings.notes, [note]);
console.log(
  "Library validation, legacy restore, private sharing boundary, undo and encrypted sync passed",
);
