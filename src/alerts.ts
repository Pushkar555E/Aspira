export type Quiet = { enabled: boolean; start: string; end: string };
export type Result = "sent" | "failed" | "uncertain" | "blocked";
export type Receipt = {
  result: Result;
  at: number;
  attempts: number;
  retryAt: number;
};
export type Alerts = { quiet: Quiet; test?: Receipt };
export const defaultAlerts: Alerts = {
  quiet: { enabled: false, start: "22:00", end: "07:00" },
};
const minute = (time: string) =>
  Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const time = (s: string) =>
  typeof s === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
export function validQuiet(q: Quiet) {
  return (
    !!q &&
    typeof q.enabled === "boolean" &&
    time(q.start) &&
    time(q.end) &&
    q.start !== q.end
  );
}
export function validReceipt(r: Receipt) {
  return (
    !!r &&
    ["sent", "failed", "uncertain", "blocked"].includes(r.result) &&
    Number.isSafeInteger(r.attempts) &&
    r.attempts > 0 &&
    [r.at, r.retryAt].every(
      (n) => Number.isSafeInteger(n) && n > 0 && n < 8640000000000000,
    ) &&
    r.retryAt >= r.at
  );
}
export function validAlerts(a: Alerts) {
  return (
    !!a && validQuiet(a.quiet) && (a.test === undefined || validReceipt(a.test))
  );
}
// Device wall time. Construct tomorrow locally so DST changes don't add a fixed 24 hours.
export function availableAt(q: Quiet, at: number) {
  if (!q.enabled) return at;
  const d = new Date(at),
    m = d.getHours() * 60 + d.getMinutes(),
    start = minute(q.start),
    end = minute(q.end);
  if (start < end ? m < start || m >= end : m >= end && m < start) return at;
  if (start > end && m >= start) d.setDate(d.getDate() + 1);
  d.setHours(Math.floor(end / 60), end % 60, 0, 0);
  return +d;
}
export function receipt(
  result: Result,
  at: number,
  previous?: Receipt,
  wait = 0,
): Receipt {
  const attempts = (previous?.attempts ?? 0) + 1;
  const delay = Math.max(
    wait,
    Math.min(3600000, 30000 * 2 ** Math.min(7, attempts - 1)),
  );
  return {
    result,
    at,
    attempts,
    retryAt: result === "failed" ? at + delay : at,
  };
}
export function canAttempt(
  previous: Receipt | undefined,
  q: Quiet,
  now: number,
) {
  return (
    availableAt(q, now) === now &&
    (!previous || (previous.result === "failed" && now >= previous.retryAt))
  );
}
export const pilotText =
  "Aspira has a registration update. Open your Inbox to review it.";
export type Ticket = {
  id: string;
  issued: number;
  expires: number;
  quiet: Quiet;
  zone: string;
};
export const lifetime = 15 * 60000;
export function validTicket(t: Ticket, now: number, zone: string) {
  return (
    !!t &&
    typeof t.id === "string" &&
    /^[a-f0-9]{64}$/.test(t.id) &&
    t.zone === zone &&
    validQuiet(t.quiet) &&
    Number.isSafeInteger(t.issued) &&
    Number.isSafeInteger(t.expires) &&
    t.issued <= now &&
    now < t.expires &&
    t.expires <= t.issued + lifetime
  );
}
