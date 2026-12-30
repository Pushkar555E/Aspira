import {
  canonical,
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
export const approved: readonly Feed[] = [];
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
async function bounded(response: Response) {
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
      if (size > 65536) throw Error("Feed too large");
      text += decoder.decode(value, { stream: true });
    }
    return decodeFeed(JSON.parse(text + decoder.decode()));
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
    const result = await bounded(res);
    const at = clock();
    return {
      ...observe(e, result.state, at, evidence(result.facts, at)),
      retry: undefined,
    };
  } catch {
    return observe(e, "Timeout", clock());
  }
}
