import type { Task } from "./plan";
export const statuses = [
  "Unknown",
  "Announced",
  "Open",
  "Waitlisted",
  "Closed",
] as const;
export type Status = (typeof statuses)[number];
export const fields = [
  "Fee",
  "Eligibility",
  "Certificate",
  "Food",
  "Merchandise",
] as const;
export type Field = (typeof fields)[number];
export const values: Record<Field, readonly string[]> = {
  Fee: ["Unknown", "Free", "Paid"],
  Eligibility: ["Unknown", "Everyone", "Students", "Restricted"],
  Certificate: ["Unknown", "Offered", "Not offered", "Historical"],
  Food: ["Unknown", "Offered", "Not offered", "Historical"],
  Merchandise: ["Unknown", "Offered", "Not offered", "Historical"],
};
export type Fact = { value: string; at: number };
export type Evidence = Record<Field, Fact>;
export type Details = {
  title: string;
  city: string;
  source: string;
  edition: string;
  date: string;
  start: number;
  end: number;
  deadline?: number;
};
export type Observation = {
  state: Status;
  at: number;
  notice: boolean;
  read: boolean;
  fee?: string;
  eligibility?: string;
};
export type Listing = Details & {
  id: string;
  sample: boolean;
  watch: boolean;
  reminder: boolean;
  evidence: Evidence;
  retry?: number;
  suspended?: boolean;
  history: Observation[];
  lastOK: number;
  attempt: number;
  failures: number;
  step: number;
};
export const interval = 30 * 60 * 1000;
export function canonical(raw: string) {
  try {
    const u = new URL(raw);
    if (
      u.protocol !== "https:" ||
      u.username ||
      u.password ||
      u.search ||
      u.hash ||
      u.href.length > 500
    )
      return "";
    return u.href.replace(/\/$/, "");
  } catch {
    return "";
  }
}
export function identity(d: Pick<Details, "source" | "edition">) {
  return JSON.stringify([canonical(d.source), d.edition.trim().toLowerCase()]);
}
export function localInstant(date: string, minutes: number) {
  const d = new Date(date + "T00:00:00");
  d.setMinutes(minutes);
  return +d;
}
const timestamp = (n: number) =>
  Number.isSafeInteger(n) && n > 0 && n < 8640000000000000;
const text = (v: string, max: number) =>
  typeof v === "string" && !!v.trim() && v.length <= max;
export function validDetails(e: Details) {
  if (
    !e ||
    !text(e.title, 96) ||
    !text(e.city, 64) ||
    !text(e.edition, 60) ||
    !text(e.source, 500) ||
    !canonical(e.source) ||
    typeof e.date !== "string" ||
    !/^\d{4}-\d\d-\d\d$/.test(e.date)
  )
    return false;
  const date = new Date(e.date + "T12:00:00Z");
  return (
    Number.isFinite(+date) &&
    date.toISOString().slice(0, 10) === e.date &&
    Number.isInteger(e.start) &&
    Number.isInteger(e.end) &&
    e.start >= 0 &&
    e.start < e.end &&
    e.end < 1440 &&
    (e.deadline === undefined || timestamp(e.deadline))
  );
}
export function validCatalogue(rows: Listing[]) {
  return (
    Array.isArray(rows) &&
    rows.every(
      (e) =>
        validDetails(e) &&
        text(e.id, 100) &&
        [e.sample, e.watch, e.reminder].every((x) => typeof x === "boolean") &&
        (e.retry === undefined || timestamp(e.retry)) &&
        (e.suspended === undefined || typeof e.suspended === "boolean") &&
        timestamp(e.lastOK) &&
        timestamp(e.attempt) &&
        e.lastOK <= e.attempt &&
        Number.isSafeInteger(e.failures) &&
        e.failures >= 0 &&
        Number.isSafeInteger(e.step) &&
        e.step >= 0 &&
        !!e.evidence &&
        fields.every((k) => {
          const f = e.evidence[k];
          return (
            f &&
            values[k].includes(f.value) &&
            timestamp(f.at) &&
            f.at <= e.lastOK
          );
        }) &&
        Array.isArray(e.history) &&
        e.history.length > 0 &&
        e.history.every(
          (h, i) =>
            h &&
            statuses.includes(h.state) &&
            timestamp(h.at) &&
            h.at <= e.lastOK &&
            (h.fee === undefined || values.Fee.includes(h.fee)) &&
            (h.eligibility === undefined ||
              values.Eligibility.includes(h.eligibility)) &&
            typeof h.notice === "boolean" &&
            typeof h.read === "boolean" &&
            (!h.notice || (i > 0 && h.state === "Open")) &&
            (!i ||
              (h.at >= e.history[i - 1].at &&
                h.state !== e.history[i - 1].state)),
        ),
    ) &&
    new Set(rows.map(identity)).size === rows.length &&
    new Set(rows.map((e) => e.id)).size === rows.length
  );
}
export function evidence(data: Partial<Record<Field, string>>, at: number) {
  return Object.fromEntries(
    fields.map((k) => [k, { value: data[k] ?? "Unknown", at }]),
  ) as Evidence;
}
export function createListing(
  d: Details,
  id: string,
  state: Status,
  facts: Evidence,
  at: number,
  sample = false,
): Listing {
  return {
    ...d,
    source: canonical(d.source),
    id,
    sample,
    watch: true,
    reminder: false,
    evidence: facts,
    history: [{ state, at, notice: false, read: true }],
    lastOK: at,
    attempt: at,
    failures: 0,
    step: 0,
  };
}
export const expired = (e: Listing, at: number) =>
  localInstant(e.date, e.end) <= at;
export const current = (e: Listing) => e.history[e.history.length - 1].state;
export const stale = (e: Listing, at: number) =>
  e.failures >= 2 || at - e.lastOK >= interval * 2;
export function observe(
  e: Listing,
  state: Status | "Timeout",
  at: number,
  facts?: Evidence,
): Listing {
  if (at < e.attempt || expired(e, at)) return e;
  if (state === "Timeout")
    return { ...e, attempt: at, failures: e.failures + 1 };
  const history = e.history.slice();
  if (current(e) !== state) {
    const lastKnown = history
      .slice()
      .reverse()
      .find((h) => h.state !== "Unknown");
    const notice =
      e.watch &&
      !!lastKnown &&
      lastKnown.state !== "Open" &&
      state === "Open" &&
      (!e.deadline || at < e.deadline);
    const recorded = facts ?? e.evidence;
    history.push({
      state,
      at,
      notice,
      read: !notice,
      fee: recorded.Fee.value,
      eligibility: recorded.Eligibility.value,
    });
  }
  return {
    ...e,
    history,
    evidence: facts ?? e.evidence,
    lastOK: at,
    attempt: at,
    failures: 0,
  };
}
export const sampleSteps = [
  "Open",
  "Open",
  "Timeout",
  "Timeout",
  "Closed",
  "Open",
] as const;
export function advance(e: Listing, now: number) {
  if (!e.sample || expired(e, now) || now < e.attempt) return e;
  return {
    ...observe(e, sampleSteps[e.step % sampleSteps.length], now),
    step: e.step + 1,
  };
}
export function statusLabel(e: Listing, now: number) {
  if (expired(e, now)) return "Expired";
  if (
    current(e) === "Open" &&
    e.history.slice(0, -1).every((h) => h.state === "Unknown")
  )
    return "Open when first checked";
  return current(e);
}
export function match(
  e: Listing,
  city: string,
  free: boolean,
  keyword: string,
) {
  const location =
    !city || e.city.toLowerCase().includes(city.trim().toLowerCase());
  const fee = e.evidence.Fee.value;
  return {
    eligible: location && (!free || fee === "Free"),
    review: location && free && fee === "Unknown",
    preferred:
      !!keyword.trim() &&
      e.title.toLowerCase().includes(keyword.trim().toLowerCase()),
  };
}
export function notices(rows: Listing[], now: number) {
  return rows
    .flatMap((e) => {
      if (expired(e, now)) return [];
      const list = e.history.flatMap((h, i) =>
        h.notice ? [{ event: e, index: i, at: h.at, read: h.read }] : [],
      );
      if (
        e.reminder &&
        e.deadline &&
        now < e.deadline &&
        current(e) !== "Closed"
      )
        list.push({
          event: e,
          index: -1,
          at: e.deadline - 86400000,
          read: false,
        });
      return list;
    })
    .sort((a, b) => b.at - a.at);
}
export function eventBlock(e: Listing): Task {
  return {
    id: "listing-" + e.id,
    title: ((e.sample ? "[Sample] " : "") + e.title).slice(0, 100),
    date: e.date,
    start: e.start,
    end: e.end,
    kind: "Event",
    locked: true,
    done: false,
  };
}
export function examples(day: string, at: number) {
  const make = (
    id: string,
    title: string,
    city: string,
    date: string,
    state: Status,
    facts: Partial<Record<Field, string>>,
  ) => {
    const d = {
      title,
      city,
      date,
      source: "https://example.org/" + id,
      edition: date,
      start: 1080,
      end: 1140,
      deadline: localInstant(date, 1080) - 3600000,
    };
    return createListing(
      d,
      "sample-" + id + "-" + date,
      state,
      evidence(facts, at),
      at,
      true,
    );
  };
  const add = (n: number) => {
    const d = new Date(day + "T12:00:00Z");
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  };
  return [
    make("cloud", "Cloud Builders Meetup", "Kolkata", add(7), "Announced", {
      Fee: "Free",
      Eligibility: "Everyone",
      Food: "Offered",
      Merchandise: "Historical",
    }),
    make("web", "Web Accessibility Workshop", "Kolkata", add(10), "Open", {
      Fee: "Free",
      Eligibility: "Students",
      Certificate: "Offered",
    }),
    make("dev", "Developer Community Day", "Kolkata", add(14), "Waitlisted", {
      Eligibility: "Restricted",
    }),
    make("ai", "Applied AI Lab", "Online", add(15), "Open", { Fee: "Paid" }),
    make("past", "Open Data Sprint", "Online", add(-1), "Closed", {
      Fee: "Free",
    }),
  ];
}
