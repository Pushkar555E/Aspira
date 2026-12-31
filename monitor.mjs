// Public monitor only. No workspace, recipient, credentials or user-supplied targets.
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const hackSource =
  "https://hackathons.hackclub.com/api/events/upcoming/";
const fossil = "https://aspira-eta.vercel.app/api/v1/events";
const hour = 3600000;
export async function publicJSON(url, limit = 512000) {
  const r = await fetch(url, {
    redirect: "error",
    credentials: "omit",
    signal: AbortSignal.timeout(58000),
  });
  if (!r.ok || !r.body) throw Error("Public data unavailable");
  let length = 0;
  const chunks = [];
  for await (const part of r.body) {
    length += part.length;
    if (length > limit) throw Error("Data too large");
    chunks.push(part);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
function label(v, max = 96) {
  return typeof v === "string"
    ? v
        .replace(/[\p{Cc}\p{Cf}]/gu, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, max)
    : "";
}
export function hackathons(rows, now) {
  if (!Array.isArray(rows)) throw Error("Unexpected catalog");
  const events = new Map();
  for (const row of rows) {
    try {
      const link = new URL(row.website);
      const title = label(row.name),
        start = Date.parse(row.start),
        end = Date.parse(row.end);
      if (
        !title ||
        !Number.isSafeInteger(start) ||
        !(end > start && end > now) ||
        link.protocol !== "https:" ||
        link.username ||
        link.password ||
        link.search ||
        link.hash ||
        link.href.length > 500
      )
        continue;
      const source = link.href.replace(/\/$/, "");
      const city =
        row.virtual === true
          ? "Online"
          : label(
              [row.city, row.country, row.hybrid === true ? "Online" : null]
                .filter(Boolean)
                .join(", "),
              64,
            );
      if (!city) continue;
      events.set(source + "|" + start, {
        source,
        title,
        city,
        start,
        end,
        state: "Unknown",
        facts: {},
      });
    } catch {
      /* Skip invalid public entries. */
    }
  }
  const sorted = [...events.values()].sort((a, b) => a.start - b.start);
  if (rows.length && !sorted.length) throw Error("No usable entries");
  return sorted.slice(0, 60);
}
export function fossEvents(data, now) {
  if (
    !Number.isSafeInteger(data?.checked) ||
    data.checked < now - hour ||
    data.checked > now + 60000 ||
    !Array.isArray(data.events) ||
    data.events.length > 4
  )
    throw Error("Stale source");
  return data.events.map(({ title, source, start, end, state, city }) => {
    if (
      !/^https:\/\/fossunited\.org\/c\/[\w-]+\/[\w-]+$/.test(source) ||
      !label(title) ||
      !label(city) ||
      !Number.isSafeInteger(start) ||
      !Number.isSafeInteger(end) ||
      end <= start ||
      !["Unknown", "Open", "Closed", "Waitlisted", "Announced"].includes(state)
    )
      throw Error("Invalid listing");
    return {
      title: label(title),
      city: label(city, 64),
      source,
      start,
      end,
      state,
    };
  });
}
export function advanceMonitor(previous, results, at) {
  const prior = previous?.items ?? [];
  const byKey = new Map(prior.filter((x) => x.end > at).map((x) => [x.key, x]));
  const changes = (previous?.changes ?? []).filter((x) => x.end > at);
  const sources = { ...previous?.sources };
  for (const name of ["foss", "hack"]) {
    const batch = results[name],
      last = sources[name];
    if (!batch) {
      sources[name] = { ok: false, checked: last?.checked ?? 0 };
      continue;
    }
    sources[name] = { ok: true, checked: batch.checked };
    for (const e of batch.events) {
      if (e.end <= at) continue;
      const key = [name, e.source, e.start].join("|");
      const old = byKey.get(key);
      const known = e.state === "Unknown" ? old?.known : e.state;
      const item = {
        ...e,
        key,
        name,
        known,
        soon: !!old?.soon,
        seen: batch.checked,
      };
      const add = (kind) =>
        changes.unshift({
          kind,
          title: e.title,
          city: e.city,
          source: e.source,
          name,
          at: batch.checked,
          start: e.start,
          end: e.end,
        });
      if (!old && last?.checked) add("New listing");
      if (
        old?.known &&
        old.known !== "Open" &&
        e.state === "Open" &&
        old.title === e.title &&
        old.end === e.end
      )
        add("Registration link appeared");
      if (!item.soon && old && e.start > at && e.start - at <= 24 * hour) {
        add("Starts within 24 hours");
        item.soon = true;
      }
      byKey.set(key, item);
    }
  }
  return {
    version: 1,
    at,
    sources,
    items: [...byKey.values()].sort((a, b) => b.seen - a.seen).slice(0, 160),
    changes: changes.slice(0, 80),
  };
}
export async function collect(previous) {
  const [foss, hack] = await Promise.allSettled([
    publicJSON(fossil),
    publicJSON(hackSource),
  ]);
  const at = Date.now(),
    batches = {};
  if (foss.status === "fulfilled") {
    try {
      batches.foss = {
        checked: foss.value.checked,
        events: fossEvents(foss.value, at),
      };
    } catch {}
  }
  if (hack.status === "fulfilled") {
    try {
      batches.hack = { checked: at, events: hackathons(hack.value, at) };
    } catch {}
  }
  if (!batches.foss && !batches.hack)
    throw Error("Neither public source responded. Keeping previous data.");
  return advanceMonitor(previous, batches, at);
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const prev = process.argv[2]
    ? JSON.parse(readFileSync(process.argv[2], "utf8"))
    : undefined;
  if (prev && prev.version !== 1) throw Error("Unsupported monitor version");
  const data = await collect(prev);
  console.log(
    "Public check",
    data.sources,
    "events",
    data.items.length,
    "changes",
    data.changes.length,
  );
  if (process.argv[3])
    writeFileSync(process.argv[3], JSON.stringify(data) + "\n");
}
