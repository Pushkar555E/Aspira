import { base, type Plan } from "./plan.ts";
import { validPlan } from "./storage.ts";

const utf = new TextEncoder();
function encode(bytes: Uint8Array) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 8192)
    s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(s).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}
function decode(text: string) {
  if (!/^[\w-]+$/.test(text)) throw Error("Invalid encoding");
  return Uint8Array.from(
    atob(text.replaceAll("-", "+").replaceAll("_", "/")),
    (c) => c.charCodeAt(0),
  );
}
export const newKey = () =>
  "asp1_" + encode(crypto.getRandomValues(new Uint8Array(32)));
export type Account = { auth: string; key: CryptoKey };
async function material(code: string) {
  if (!/^asp1_[\w-]{43}$/.test(code)) throw Error("Invalid account key");
  const raw = decode(code.slice(5));
  if (encode(raw) !== code.slice(5)) throw Error("Invalid account key");
  const master = await crypto.subtle.importKey("raw", raw, "HKDF", false, [
    "deriveKey",
    "deriveBits",
  ]);
  const params = (purpose: string) => ({
    name: "HKDF",
    hash: "SHA-256",
    salt: utf.encode("Aspira cloud v1"),
    info: utf.encode(purpose),
  });
  return { master, params };
}
// Share the checklist encryption key without giving out the original invitation credential.
export async function checklistKey(code: string) {
  const { master, params } = await material(code);
  return encode(
    new Uint8Array(
      await crypto.subtle.deriveBits(params("snapshot"), master, 256),
    ),
  );
}
export async function importChecklistKey(encoded: string) {
  if (!/^[\w-]{43}$/.test(encoded)) throw Error("Invalid key");
  return crypto.subtle.importKey("raw", decode(encoded), "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
}
export async function unlock(code: string): Promise<Account> {
  const { master, params } = await material(code);
  const key = await crypto.subtle.deriveKey(
    params("snapshot"),
    master,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
  const credential = await crypto.subtle.deriveBits(
    params("owner"),
    master,
    256,
  );
  const auth = Array.from(new Uint8Array(credential), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  return { auth, key };
}
export function snapshot(p: Plan) {
  if (!validPlan(p)) throw Error("Invalid plan");
  return JSON.stringify({
    schema: 1,
    tasks: p.tasks,
    settings: p.settings ?? base,
  });
}
export async function seal(account: Account, text: string) {
  const data = utf.encode(text);
  if (data.length > 256000) throw new SyncError(413);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    account.key,
    data,
  );
  return "v1." + encode(iv) + "." + encode(new Uint8Array(encrypted));
}
export async function decryptText(account: Account, payload: string) {
  if (typeof payload !== "string" || payload.length > 350000)
    throw Error("Invalid snapshot");
  const [v, nonce, data, ...extra] = payload.split(".");
  if (v !== "v1" || nonce?.length !== 16 || !data || extra.length)
    throw Error("Invalid snapshot");
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: decode(nonce) },
    account.key,
    decode(data),
  );
  return new TextDecoder().decode(plain);
}
export async function unseal(account: Account, payload: string): Promise<Plan> {
  const value = JSON.parse(await decryptText(account, payload));
  const plan = { rev: 0, tasks: value.tasks, settings: value.settings };
  if (value.schema !== 1 || !value.settings || !validPlan(plan))
    throw Error("Invalid snapshot");
  return plan;
}
export class SyncError extends Error {
  status: number;
  constructor(status: number) {
    super("Cloud request failed");
    this.status = status;
  }
}
export type Remote = { version: string; plan: Plan };
export async function requestCloud(
  account: Account,
  action: "create" | "read" | "replace" | "delete",
  signal: AbortSignal,
  version?: string,
  text?: string,
) {
  const payload = text === undefined ? undefined : await seal(account, text);
  const res = await fetch("/api/v1/sync", {
    method: "POST",
    redirect: "error",
    referrerPolicy: "no-referrer",
    credentials: "omit",
    cache: "no-store",
    headers: {
      Authorization: "Bearer " + account.auth,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ action, version, payload }),
    signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]),
  });
  if (!res.ok) throw new SyncError(res.status);
  const body = await res.json();
  if (action === "delete" && body.deleted === true) return { version: "" };
  if (typeof body.version !== "string" || !body.version)
    throw Error("Invalid version");
  return {
    version: body.version as string,
    plan: action === "read" ? await unseal(account, body.payload) : undefined,
  };
}
export function direction(local: string, remote: string, baseline?: string) {
  if (local === remote) return "equal";
  if (baseline === local) return "pull";
  if (baseline === remote) return "push";
  return "review";
}
