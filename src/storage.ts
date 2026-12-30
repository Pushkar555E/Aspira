import type { Plan, Task } from "./plan";

export const categories = ["Study", "Project", "Personal", "Event"];
export type Profile = { id: string; name: string };
export const defaults: Profile[] = [
  { id: "demo", name: "Demo workspace" },
  { id: "personal", name: "My workspace" },
];
const custom = (id: string) => /^profile-[a-f0-9-]{36}$/.test(id);
export function validDay(day: unknown): day is string {
  if (typeof day !== "string" || !/^\d{4}-\d\d-\d\d$/.test(day)) return false;
  const date = new Date(day + "T00:00:00Z");
  return Number.isFinite(+date) && date.toISOString().slice(0, 10) === day;
}
function validTasks(rows: unknown): rows is Task[] {
  return (
    Array.isArray(rows) &&
    rows.every(
      (t) =>
        t &&
        typeof t.id === "string" &&
        typeof t.title === "string" &&
        t.title.trim() &&
        t.title.length <= 100 &&
        validDay(t.date) &&
        categories.includes(t.kind) &&
        typeof t.done === "boolean" &&
        typeof t.locked === "boolean" &&
        Number.isInteger(t.start) &&
        Number.isInteger(t.end) &&
        t.start >= 0 &&
        t.start < t.end &&
        t.end < 1440,
    ) &&
    new Set(rows.map((t) => t.id)).size === rows.length
  );
}
export function validPlan(value: unknown): value is Plan {
  const p = value as Plan;
  return (
    !!p &&
    Number.isSafeInteger(p.rev) &&
    p.rev >= 0 &&
    validTasks(p.tasks) &&
    (p.previous === undefined || validTasks(p.previous))
  );
}
function validProfile(p: Profile) {
  return (
    p &&
    typeof p.id === "string" &&
    (custom(p.id) || defaults.some((d) => d.id === p.id)) &&
    typeof p.name === "string" &&
    p.name.trim() &&
    p.name.length <= 40
  );
}
export function archive(profile: Profile, plan: Plan) {
  return { version: 3, space: profile.id, name: profile.name, plan };
}
export function parseBackup(text: string) {
  const data = JSON.parse(text);
  const legacy = data?.version === undefined;
  const profile = {
    id: data?.space,
    name: legacy ? defaults.find((d) => d.id === data.space)?.name : data.name,
  };
  const plan = legacy ? { rev: 0, tasks: data?.plan?.tasks } : data.plan;
  if (
    (!legacy && data.version !== 3) ||
    !validProfile(profile) ||
    !validPlan(plan)
  )
    throw Error("Invalid backup");
  return { profile: profile as Profile, plan };
}

export function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    // File URLs can share an IndexedDB origin. Scope each standalone copy to its path.
    const name =
      "aspira" + (location.protocol === "file:" ? ":" + location.pathname : "");
    const request = indexedDB.open(name, 1);
    request.onupgradeneeded = () => {
      for (const store of ["profiles", "plans", "recovery"])
        request.result.createObjectStore(store);
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () =>
      reject(Error("Close other Aspira tabs and retry."));
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
  });
}

export class Stale extends Error {}
// Resolve only after the entire transaction commits, including undo and profile changes.
function transaction<T>(
  db: IDBDatabase,
  mode: IDBTransactionMode,
  run: (
    tx: IDBTransaction,
    done: (value: T) => void,
    abort: (e: unknown) => void,
  ) => void,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(["profiles", "plans", "recovery"], mode);
    let result: T;
    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(tx.error ?? Error("Storage transaction aborted"));
    run(
      tx,
      (v) => {
        result = v;
      },
      (e) => {
        reject(e);
        tx.abort();
      },
    );
  });
}

export function initialise(db: IDBDatabase, demo: Task[]) {
  return transaction<Profile[]>(db, "readwrite", (tx, done, abort) => {
    const profiles = tx.objectStore("profiles"),
      plans = tx.objectStore("plans");
    const query = profiles.getAll();
    query.onsuccess = () => {
      try {
        const list: Profile[] = query.result;
        if (list.length) {
          if (
            !list.every(validProfile) ||
            !defaults.every((d) => list.some((p) => p.id === d.id))
          )
            throw Error("Invalid profile registry");
          done(list);
          return;
        }
        for (const profile of defaults) {
          const raw = localStorage.getItem("aspira.v1." + profile.id);
          let plan: unknown = {
            rev: 0,
            tasks: profile.id === "demo" ? demo : [],
          };
          if (raw !== null) {
            try {
              plan = JSON.parse(raw);
            } catch {
              plan = null;
            }
          }
          profiles.add(profile, profile.id);
          if (validPlan(plan)) plans.add(plan, profile.id);
          else tx.objectStore("recovery").add(raw, profile.id);
        }
        done(defaults);
      } catch (e) {
        abort(e);
      }
    };
  });
}
export function loadPlan(db: IDBDatabase, id: string) {
  return transaction<{ plan: Plan | null; raw?: unknown }>(
    db,
    "readonly",
    (tx, done) => {
      const req = tx.objectStore("plans").get(id);
      req.onsuccess = () => {
        if (validPlan(req.result)) done({ plan: req.result });
        else {
          const old = tx.objectStore("recovery").get(id);
          old.onsuccess = () =>
            done({ plan: null, raw: req.result ?? old.result });
        }
      };
    },
  );
}
export function addProfile(db: IDBDatabase, profile: Profile, plan: Plan) {
  return transaction<void>(db, "readwrite", (tx, done, abort) => {
    if (!validProfile(profile) || !custom(profile.id) || !validPlan(plan))
      return abort(Error("Invalid workspace"));
    tx.objectStore("profiles").add(profile, profile.id);
    tx.objectStore("plans").add(plan, profile.id);
    done();
  });
}
export function writePlan(
  db: IDBDatabase,
  id: string,
  expected: Plan | null,
  next: Plan,
) {
  return transaction<void>(db, "readwrite", (tx, done, abort) => {
    const store = tx.objectStore("plans"),
      req = store.get(id);
    req.onsuccess = () => {
      if (!validPlan(next)) return abort(Error("Invalid plan"));
      if (expected === null) {
        if (validPlan(req.result)) return abort(new Stale());
        if (req.result !== undefined)
          tx.objectStore("recovery").put(req.result, id);
      } else if (
        !validPlan(req.result) ||
        req.result.rev !== expected.rev ||
        next.rev !== expected.rev + 1
      ) {
        return abort(new Stale());
      }
      store.put(next, id);
      done();
    };
  });
}
