import {
  canonical,
  createListing,
  validDetails,
  expired,
  type Details,
  evidence,
  fields,
  identity,
  interval,
  observe,
  statuses,
  values,
  type Listing,
  type Status,
  type Field,
} from "./discovery.ts";

export type Feed = { source: string; edition: string; endpoint: string };
// Only an operator can add a reviewed, public JSON endpoint. Never use a URL from a backup as a fetch target.
export const foss = {
  source: "https://fossunited.org/events",
  edition: "FOSS United",
  endpoint: "/api/v1/events",
};
export const approved: readonly Feed[] = [foss];
export function feedFor(event: Listing) {
  return !event.sample
    ? approved.find(
        (f) => canonical(f.endpoint) && identity(f) === identity(event),
      )
    : undefined;
}
type Check = { state: Status; facts: Partial<Record<Field, string>> };
export function decodeFeed(json: unknown): Check {
  const data = json as Check;
  if (
    !data ||
    !statuses.includes(data.state) ||
    !data.facts ||
    !fields.every((k) => values[k].includes(data.facts[k] ?? ""))
  )
    throw Error("Incomplete observation");
  return { state: data.state, facts: data.facts };
}
export async function bounded(
  response: Response,
  limit = 65536,
): Promise<unknown> {
  if (
    !response.headers
      .get("Content-Type")
      ?.toLowerCase()
      .startsWith("application/json") ||
    !response.body
  )
    throw Error("Unexpected response");
  const reader = response.body.getReader(),
    decoder = new TextDecoder();
  let size = 0,
    text = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > limit) throw Error("Feed too large");
      text += decoder.decode(value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } finally {
    await reader.cancel();
  }
}
export async function refresh(
  e: Listing,
  clock: () => number,
  request: typeof fetch = fetch,
) {
  const feed = feedFor(e),
    now = clock();
  if (
    !feed ||
    e.suspended ||
    now < Math.max(e.attempt + interval, e.retry ?? 0)
  )
    return e;
  try {
    const res = await request(feed.endpoint, {
      method: "GET",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      const at = clock(),
        failed = observe(e, "Timeout", at);
      if (res.status === 401 || res.status === 403)
        return { ...failed, suspended: true };
      if (res.status === 429) {
        const retry = res.headers.get("Retry-After") ?? "";
        const retryAt = /^\d+$/.test(retry)
          ? at + Number(retry) * 1000
          : Date.parse(retry);
        return {
          ...failed,
          retry: Math.max(
            at + 2 * interval,
            Number.isFinite(retryAt) ? retryAt : 0,
          ),
        };
      }
      return failed;
    }
    const result = decodeFeed(await bounded(res));
    const at = clock();
    return {
      ...observe(e, result.state, at, evidence(result.facts, at)),
      retry: undefined,
    };
  } catch {
    return observe(e, "Timeout", clock());
  }
}

const publicURL =
  /^https:\/\/fossunited\.org\/c\/[a-z0-9_-]{1,70}\/[a-z0-9_-]{1,110}$/i;
export function connected(e: Listing) {
  return (
    !e.sample &&
    e.id.startsWith("foss-") &&
    publicURL.test(e.source) &&
    e.edition.startsWith("FOSS United ")
  );
}
type LiveEvent = Check & {
  title: string;
  city: string;
  source: string;
  start: number;
  end: number;
};
export type Bulletin = {
  checked: number;
  partial: boolean;
  events: LiveEvent[];
};
export function decodeBulletin(input: unknown, now: number): Bulletin {
  const data = input as Bulletin;
  if (
    !data ||
    !Number.isSafeInteger(data.checked) ||
    data.checked > now + 60000 ||
    now - data.checked > 2 * interval ||
    typeof data.partial !== "boolean" ||
    !Array.isArray(data.events) ||
    !data.events.length ||
    data.events.length > 4
  )
    throw Error("Stale or incomplete feed");
  const seen = new Set<string>();
  for (const e of data.events) {
    if (
      !e ||
      typeof e.source !== "string" ||
      !publicURL.test(e.source) ||
      seen.has(e.source) ||
      typeof e.title !== "string" ||
      !e.title.trim() ||
      e.title.length > 96 ||
      typeof e.city !== "string" ||
      !e.city.trim() ||
      e.city.length > 64 ||
      !Number.isSafeInteger(e.start) ||
      !Number.isSafeInteger(e.end) ||
      e.start < 1 ||
      e.end >= 8640000000000000 ||
      e.start >= e.end ||
      !statuses.includes(e.state) ||
      !e.facts ||
      typeof e.facts !== "object" ||
      Array.isArray(e.facts) ||
      !Object.entries(e.facts).every(
        ([k, v]) =>
          fields.includes(k as Field) && values[k as Field].includes(v),
      )
    )
      throw Error("Invalid event");
    seen.add(e.source);
  }
  return data;
}
export async function loadPublic(
  clock: () => number,
  signal: AbortSignal,
  request: typeof fetch = fetch,
) {
  const response = await request(foss.endpoint, {
    credentials: "omit",
    referrerPolicy: "no-referrer",
    redirect: "error",
    signal: AbortSignal.any([signal, AbortSignal.timeout(56000)]),
  });
  if (!response.ok) throw Error("Organizer unavailable");
  return decodeBulletin(await bounded(response), clock());
}
function localDay(d: Date) {
  return new Date(+d - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}
export function draftPublic(e: LiveEvent, at: number, id: string) {
  const a = new Date(e.start),
    b = new Date(e.end);
  if (localDay(a) !== localDay(b)) return;
  const d: Details = {
    source: e.source,
    edition:
      "FOSS United " + new Date(e.start + 19800000).toISOString().slice(0, 10),
    title: e.title,
    city: e.city,
    date: localDay(a),
    start: a.getHours() * 60 + a.getMinutes(),
    end: b.getHours() * 60 + b.getMinutes(),
  };
  if (!validDetails(d)) return;
  return createListing(d, "foss-" + id, e.state, evidence(e.facts, at), at);
}
export function updateWatches(
  rows: Listing[],
  data: Bulletin | undefined,
  now: number,
) {
  return rows.map((e) => {
    if (
      !connected(e) ||
      !e.watch ||
      expired(e, now) ||
      now < e.attempt + interval
    )
      return e;
    if (data && data.checked <= e.attempt) return e;
    const hit = data?.events.find((x) => x.source === e.source);
    const candidate = hit && data && draftPublic(hit, data.checked, "check");
    if (
      !hit ||
      !candidate ||
      identity(candidate) !== identity(e) ||
      candidate.start !== e.start ||
      candidate.end !== e.end ||
      candidate.date !== e.date ||
      candidate.city !== e.city ||
      candidate.title !== e.title ||
      !data
    )
      return observe(e, "Timeout", now);
    if (hit.state === "Unknown") return observe(e, "Timeout", now);
    return observe(e, hit.state, data.checked, candidate.evidence);
  });
}
