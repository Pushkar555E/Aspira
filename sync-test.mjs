import assert from "node:assert/strict";
import { makeHandler } from "./api/v1/sync.js";
import {
  unlock,
  newKey,
  seal,
  unseal,
  snapshot,
  direction,
} from "./src/cloud.ts";
import { BlobPreconditionFailedError } from "@vercel/blob";
const a = await unlock(newKey()),
  b = await unlock(newKey());
const plan = {
  rev: 1,
  previous: [],
  tasks: [
    {
      id: "id",
      date: "2030-01-01",
      start: 600,
      end: 660,
      title: "Private homework",
      kind: "Study",
      locked: false,
      done: false,
    },
  ],
};
const text = snapshot(plan),
  body = await seal(a, text);
assert(!text.includes("previous"));
assert(!body.includes("Private"));
assert.equal(snapshot(await unseal(a, body)), text);
await assert.rejects(unseal(b, body));
await assert.rejects(
  unseal(a, await seal(a, '{"schema":1,"tasks":[],"settings":{}}')),
);
await assert.rejects(seal(a, "x".repeat(256001)));
assert.equal(direction("one", "two", "one"), "pull");
assert.equal(direction("one", "two", "two"), "push");
assert.equal(direction("one", "two", "other"), "review");
assert.equal(direction("one", "one"), "equal");
const files = new Map();
let n = 0;
const api = makeHandler({
  async get(path, opts) {
    assert.equal(opts.useCache, false);
    assert.equal(opts.access, "private");
    const prior = files.get(path);
    if (!prior) return null;
    return {
      stream: new Response(prior.body).body,
      blob: { etag: prior.etag, size: prior.body.length },
    };
  },
  async put(path, payload, opts) {
    assert.equal(opts.access, "private");
    if (
      files.has(path) &&
      (!opts.allowOverwrite || opts.ifMatch !== files.get(path).etag)
    )
      throw new BlobPreconditionFailedError();
    const etag = "version" + ++n;
    files.set(path, { body: payload, etag });
    return { etag };
  },
  async del(path, opts) {
    assert.equal(opts.ifMatch, files.get(path).etag);
    files.delete(path);
  },
});
async function call(owner, action, version, payload, extra = {}) {
  const res = {
    setHeader(key, v) {
      if (key === "Cache-Control") assert(v.includes("no-store"));
    },
    status(code) {
      this.code = code;
      return this;
    },
    json(data) {
      return { code: this.code, ...data };
    },
  };
  return api(
    {
      method: "POST",
      url: "/api/v1/sync",
      headers: {
        host: "unit.test",
        origin: "https://unit.test",
        authorization: "Bearer " + owner.auth,
        "content-type": "application/json",
      },
      body: { action, version, payload },
      ...extra,
    },
    res,
  );
}
assert.equal((await call(a, "read", null, null, { headers: {} })).code, 403);
assert.equal((await call({ auth: "" }, "read")).code, 401);
assert.equal((await call(a, "create", null, "plaintext")).code, 400);
const initial = await call(a, "create", undefined, body);
assert.equal(initial.code, 200);
assert.equal((await call(a, "create", undefined, body)).code, 409);
assert.equal((await call(b, "read")).code, 404);
assert.equal((await call(b, "replace", initial.version, body)).code, 404);
assert.equal((await call(b, "delete", initial.version)).code, 404);
assert.equal((await call(a, "read")).payload, body);
const results = await Promise.all([
  call(a, "replace", initial.version, body),
  call(a, "replace", initial.version, body),
]);
assert.deepEqual(results.map((v) => v.code).sort(), [200, 409]);
assert.equal((await call(a, "delete", initial.version)).code, 409);
assert.equal(
  (await call(a, "delete", (await call(a, "read")).version)).code,
  200,
);
assert.equal((await call(a, "read")).code, 404);
assert.equal(files.size, 0);
console.log(
  "Cloud snapshot validation, ownership, private reads, concurrent writes and deletion passed",
);

import { ownerCode, keys, checklist } from "./src/share.ts";
const items = checklist(plan.tasks);
assert.deepEqual(Object.keys(items[0]), [
  "title",
  "date",
  "start",
  "end",
  "done",
]);
assert.throws(() => checklist([]));
assert.throws(() => checklist([{ ...items[0], start: -10 }]));
assert.throws(() => checklist(Array(31).fill(items[0])));
for (const role of ["viewer", "editor"]) {
  const owner = await keys(ownerCode()),
    guest = await keys(owner.invite);
  const payload = await seal(owner.guest, JSON.stringify(items));
  const share = (actor, action, version, id = owner.id) =>
    call(actor, action, version, payload, {
      socket: { remoteAddress: role },
      body: {
        scope: "share",
        id,
        grant: owner.grant,
        role: action === "create" ? role : "editor",
        action,
        version,
        payload,
      },
    });
  const created = await share(owner, "create");
  assert.equal(created.code, 200);
  assert.equal((await share(guest, "read")).access, role);
  assert.equal((await share(guest, "read", "", "0".repeat(64))).code, 404);
  assert.equal((await share(b, "read")).code, 404);
  assert.equal((await call(guest, "read")).code, 404);
  assert.equal((await share(guest, "delete", created.version)).code, 403);
  assert.equal(
    (await share(guest, "replace", created.version)).code,
    role === "editor" ? 200 : 403,
  );
  const version = (await share(owner, "read")).version;
  assert.equal((await share(owner, "replace", version)).code, 200);
  assert.equal((await share(owner, "replace", version)).code, 409);
  assert.equal(
    (await share(owner, "delete", (await share(owner, "read")).version)).code,
    200,
  );
  assert.equal((await share(guest, "read")).code, 404);
  assert.equal((await share(guest, "create")).code, 403);
}
console.log(
  "Selected fields, guest isolation, roles, stale edits and revocation passed",
);

import { newMember } from "./src/share.ts";
const secret = ownerCode(),
  admin = await keys(secret),
  original = await keys(admin.invite);
const extra = await newMember(secret, "Private label", "editor"),
  member = await keys(extra.code);
const current = await seal(admin.guest, JSON.stringify(items));
const access = (actor, action, version, members) =>
  call(actor, action, version, current, {
    socket: { remoteAddress: "members" },
    body: {
      scope: "share",
      id: admin.id,
      action,
      version,
      members,
      payload: current,
      role: "viewer",
      grant: admin.grant,
    },
  });
const legacy = await access(admin, "create");
const old = (await access(admin, "read")).members;
const { grant, note, role } = extra;
assert(!note.includes("Private label"));
assert.equal((await access(original, "manage", legacy.version, [])).code, 403);
assert.equal(
  (await access(admin, "manage", legacy.version, Array(11).fill(old[0]))).code,
  400,
);
assert.equal(
  (await access(admin, "manage", legacy.version, [...old, ...old])).code,
  400,
);
const added = await access(admin, "manage", legacy.version, [
  ...old,
  { grant, note, role },
]);
assert.equal(added.code, 200);
assert.equal((await access(admin, "manage", legacy.version, [])).code, 409);
assert.equal((await access(member, "read")).members, undefined);
assert.equal((await access(member, "manage", added.version, [])).code, 403);
const reduced = await access(admin, "manage", added.version, [
  { grant, note, role: "viewer" },
]);
assert.equal((await access(original, "read")).code, 404);
assert.equal((await access(member, "replace", reduced.version)).code, 403);
assert.equal((await access(member, "read")).payload, current);
const empty = await access(admin, "manage", reduced.version, []);
assert.equal((await access(member, "read")).code, 404);
assert.equal((await access(admin, "read")).payload, current);
assert.equal((await access(admin, "delete", empty.version)).code, 200);
console.log(
  "Legacy grants, invitation limits, role isolation, stale management and selective removal passed",
);
