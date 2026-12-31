import {
  canonical,
  createListing,
  evidence,
  validDetails,
} from "./discovery.ts";
import { bounded } from "./organizer.ts";
type Entry = {
  title: string;
  city: string;
  start: number;
  end: number;
  source: string;
};
type Source = { ok: boolean; checked: number };
type Change = Entry & { name: "hack" | "foss"; kind: string; at: number };
export type Report = {
  at: number;
  sources: { hack: Source; foss: Source };
  events: Entry[];
  changes: Change[];
};
function valid(e: Entry) {
  return (
    !!e &&
    typeof e.title === "string" &&
    e.title.trim() &&
    e.title.length <= 96 &&
    typeof e.city === "string" &&
    e.city.trim() &&
    e.city.length <= 64 &&
    Number.isSafeInteger(e.start) &&
    e.start > 0 &&
    Number.isSafeInteger(e.end) &&
    e.end > e.start &&
    e.end < 8640000000000000 &&
    typeof e.source === "string" &&
    canonical(e.source) === e.source &&
    !!e.source
  );
}
export async function readReport(signal: AbortSignal, clock: () => number) {
  const r = await fetch("/api/v1/updates", {
    credentials: "omit",
    redirect: "error",
    referrerPolicy: "no-referrer",
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
  });
  if (!r.ok) throw Error("Monitor unavailable");
  const d = (await bounded(r, 180000)) as Report;
  if (
    !d ||
    !Number.isSafeInteger(d.at) ||
    d.at <= 0 ||
    d.at > clock() + 60000 ||
    ![d.sources?.hack, d.sources?.foss].every(
      (s) =>
        s &&
        typeof s.ok === "boolean" &&
        Number.isSafeInteger(s.checked) &&
        s.checked >= 0 &&
        s.checked <= d.at + 60000,
    ) ||
    !Array.isArray(d.events) ||
    d.events.length > 60 ||
    !d.events.every(valid) ||
    !Array.isArray(d.changes) ||
    d.changes.length > 80 ||
    !d.changes.every(
      (c) =>
        valid(c) &&
        ["hack", "foss"].includes(c.name) &&
        Number.isSafeInteger(c.at) &&
        c.at <= d.at &&
        [
          "New listing",
          "Registration link appeared",
          "Starts within 24 hours",
        ].includes(c.kind),
    )
  )
    throw Error("Invalid monitor report");
  return d;
}
export function localListing(e: Entry, checked: number) {
  const a = new Date(e.start),
    b = new Date(e.end);
  if (a.toDateString() !== b.toDateString()) return;
  const details = {
    title: e.title,
    city: e.city,
    source: e.source,
    edition: "Hack Club " + a.toISOString().slice(0, 10),
    date: new Date(+a - a.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 10),
    start: a.getHours() * 60 + a.getMinutes(),
    end: b.getHours() * 60 + b.getMinutes(),
  };
  if (!validDetails(details)) return;
  return {
    ...createListing(
      details,
      crypto.randomUUID(),
      "Unknown",
      evidence({}, checked),
      checked,
    ),
    watch: false,
  };
}
export const includesText = (value: string, term: string) =>
  value.toLowerCase().includes(term.trim().toLowerCase());
export function matchingChanges(
  report: Report,
  city: string,
  search: string,
  now: number,
) {
  return report.changes.filter(
    (c) =>
      c.end > now &&
      includesText(c.city, city) &&
      includesText(c.title, search),
  );
}
