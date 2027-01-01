import { newKey, unlock, seal, decryptText, SyncError } from "./cloud.ts";
import type { Task } from "./plan.ts";

export type Item = Pick<Task, "title" | "date" | "start" | "end" | "done">;
export function project({ title, date, start, end, done }: Item): Item {
  return { title, date, start, end, done };
}
export function checklist(raw: unknown): Item[] {
  if (
    !Array.isArray(raw) ||
    !raw.length ||
    raw.length > 30 ||
    !raw.every(
      (t) =>
        t &&
        typeof t.title === "string" &&
        t.title.trim() &&
        t.title.length <= 100 &&
        typeof t.done === "boolean" &&
        typeof t.date === "string" &&
        /^\d{4}-\d\d-\d\d$/.test(t.date) &&
        Number.isInteger(t.start) &&
        Number.isInteger(t.end) &&
        t.start >= 0 &&
        t.start < t.end &&
        t.end <= 1440,
    )
  )
    throw Error("Invalid checklist");
  return raw.map(project);
}
export type Role = "viewer" | "editor";
export type Board = {
  version: string;
  access: Role | "owner";
  role: Role;
  items: Item[];
  invite?: string;
};
export const ownerCode = () =>
  "own1." + newKey().slice(5) + "." + newKey().slice(5);
async function hash(value: string) {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(bytes), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
}
export async function keys(code: string) {
  const [kind, first, last, ...rest] = code.split(".");
  const owner = kind === "own1";
  if (
    rest.length ||
    (!owner && (kind !== "join1" || !/^[a-f0-9]{64}$/.test(first)))
  )
    throw Error("Invalid code");
  const guest = await unlock("asp1_" + last);
  const auth = owner ? (await unlock("asp1_" + first)).auth : guest.auth;
  const id = owner ? await hash(auth) : first;
  return {
    guest,
    auth,
    id,
    grant: await hash(guest.auth),
    invite: owner ? "join1." + id + "." + last : undefined,
  };
}
export async function send(
  code: string,
  action: "create" | "read" | "replace" | "delete",
  signal: AbortSignal,
  version?: string,
  items?: Item[],
  role?: Role,
) {
  const { guest, auth, id, grant, invite } = await keys(code);
  const payload = items
    ? await seal(guest, JSON.stringify(checklist(items)))
    : undefined;
  const res = await fetch("/api/v1/sync", {
    method: "POST",
    redirect: "error",
    credentials: "omit",
    cache: "no-store",
    referrerPolicy: "no-referrer",
    signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]),
    headers: {
      Authorization: "Bearer " + auth,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      scope: "share",
      id,
      action,
      version,
      payload,
      ...(action === "create" ? { grant, role } : {}),
    }),
  });
  if (!res.ok) throw new SyncError(res.status);
  const result = await res.json();
  if (action === "delete") {
    if (!result.deleted) throw Error();
    return;
  }
  if (!result.version) throw Error();
  if (action !== "read") return result.version as string;
  let list: Item[] = [];
  try {
    list = checklist(JSON.parse(await decryptText(guest, result.payload)));
  } catch {
    if (!invite) throw Error();
  }
  return {
    version: result.version,
    items: list,
    invite,
    access: result.access,
    role: result.role,
  } as Board;
}
