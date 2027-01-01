import type { Task } from "./plan";
import { formatMinute } from "./semester.ts";
const escapeText = (s: string) =>
  s
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/[,;]/g, "\\$&");
const encoder = new TextEncoder();
function fold(line: string) {
  let out = "",
    length = 0;
  for (const c of line) {
    const size = encoder.encode(c).length;
    if (length + size > 75) {
      out += "\r\n ";
      length = 1;
    }
    out += c;
    length += size;
  }
  return out;
}
const stamp = (d: Date) =>
  d
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d+Z$/, "Z");
function instant(day: string, m: number) {
  const local = day + "T" + formatMinute(m);
  const d = new Date(local + ":00");
  if (d.getHours() * 60 + d.getMinutes() !== m)
    throw Error(
      "A block falls in a daylight saving gap. Adjust the time first.",
    );
  return stamp(d);
}
export function calendar(
  tasks: Task[],
  workspace: string,
  now: Date,
  alarms = false,
) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Aspira//Planner 0.5//EN",
    "CALSCALE:GREGORIAN",
  ];
  for (const t of tasks) {
    const uid = encodeURIComponent(workspace) + "/" + encodeURIComponent(t.id);
    lines.push(
      "BEGIN:VEVENT",
      "UID:" + uid + "@aspira.local",
      "DTSTAMP:" + stamp(now),
      "DTSTART:" + instant(t.date, t.start),
      "DTEND:" + instant(t.date, t.end),
      "SUMMARY:" + escapeText(t.title),
      "CLASS:PRIVATE",
      ...(alarms &&
      !t.done &&
      t.remind !== undefined &&
      +new Date(t.date + "T" + formatMinute(t.start) + ":00") -
        t.remind * 60000 >
        +now
        ? [
            "BEGIN:VALARM",
            "ACTION:DISPLAY",
            "DESCRIPTION:Aspira reminder",
            "TRIGGER:" + (t.remind === 0 ? "PT0M" : "-PT" + t.remind + "M"),
            "END:VALARM",
          ]
        : []),
      "END:VEVENT",
    );
  }
  return lines.concat("END:VCALENDAR").map(fold).join("\r\n") + "\r\n";
}
