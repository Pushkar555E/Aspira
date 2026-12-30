import { validDay, categories } from "./storage.ts";
import type { Task } from "./plan.ts";
export const formats = ["csv", "xlsx", "md", "ics", "json"] as const;
export type Format = (typeof formats)[number];
export const columns = ["title", "date", "start", "end", "kind"];
type Row = { cells: string[]; uid?: string; done?: boolean };
type Parsed = { rows: Row[]; ignored: string[]; invalid: number };
export type Candidate = { task: Task; overlap: boolean };
export type Preview = {
  items: Candidate[];
  duplicates: number;
  invalid: number;
  ignored: string[];
  changed: number;
};
export function csv(s: string) {
  const rows: string[][] = [];
  let row: string[] = [],
    value = "",
    quoted = false,
    closed = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c !== '"') value += c;
      else if (s[i + 1] === '"') {
        value += '"';
        i++;
      } else {
        quoted = false;
        closed = true;
      }
    } else if (c === "," || c === "\n") {
      row.push(value);
      value = "";
      closed = false;
      if (row.length > 64) throw Error("Too many columns.");
      if (c === "\n") {
        rows.push(row);
        row = [];
        if (rows.length > 1001) throw Error("Use at most 1,000 rows.");
      }
    } else if (!closed && c === '"' && !value) quoted = true;
    else if (closed || c === '"') throw Error("Check CSV quotes.");
    else value += c;
  }
  if (quoted) throw Error("Incomplete CSV field.");
  if (value || row.length || closed) rows.push([...row, value]);
  return rows;
}
export function table(grid: string[][]): Parsed {
  const headers = Array.from(grid[0] ?? [], (x) =>
    (x ?? "").trim().toLowerCase(),
  );
  if (
    !columns.slice(0, 4).every((k) => headers.includes(k)) ||
    new Set(headers).size !== headers.length
  )
    throw Error("Use distinct headers including title, date, start and end.");
  return {
    rows: grid.slice(1).map((row) => ({
      cells: columns.map((k) => row[headers.indexOf(k)] ?? ""),
    })),
    ignored: headers.filter((k) => !columns.includes(k)),
    invalid: 0,
  };
}
function notes(s: string): Parsed {
  const rows: Row[] = [];
  let invalid = 0;
  for (const line of s.split("\n")) {
    if (!line.trim()) continue;
    const match =
      /^\s*[-*] \[([ xX])\] (\d{4}-\d\d-\d\d) (\d\d:\d\d)-(\d\d:\d\d) (.+)$/.exec(
        line,
      );
    if (!match) {
      invalid++;
      continue;
    }
    rows.push({
      cells: [match[5], match[2], match[3], match[4]],
      done: match[1] !== " ",
    });
  }
  return { rows, invalid, ignored: [] };
}
function instant(value: string) {
  const m = /^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)00(Z?)$/.exec(value);
  if (!m) return;
  const day = m[1] + "-" + m[2] + "-" + m[3],
    time = m[4] + ":" + m[5];
  if (!validDay(day) || !validTime(time)) return;
  const d = new Date(day + "T" + time + ":00" + m[6]);
  if (!m[6]) return [day, time];
  return [
    [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, "0"),
      String(d.getDate()).padStart(2, "0"),
    ].join("-"),
    d.toTimeString().slice(0, 5),
  ];
}
function ics(s: string): Parsed {
  const rows: Row[] = [],
    ignored = new Set<string>();
  let invalid = 0;
  const lines = s
    .replace(/\n[ \t]/g, "")
    .trim()
    .split("\n");
  if (lines[0] !== "BEGIN:VCALENDAR" || lines.at(-1) !== "END:VCALENDAR")
    throw Error("Expected an iCalendar file.");
  if (lines.some((line) => /^METHOD:CANCEL/i.test(line)))
    throw Error("Calendar cancellations cannot be imported as tasks.");
  let event: Map<string, string> | undefined,
    bad = false;
  for (const line of lines) {
    if (line === "BEGIN:VEVENT") {
      event = new Map();
      bad = false;
      continue;
    }
    if (!event) continue;
    if (line === "END:VEVENT") {
      const a = instant(event.get("DTSTART") ?? ""),
        b = instant(event.get("DTEND") ?? "");
      const title = event
        .get("SUMMARY")
        ?.replace(/\\([nN,;\\])/g, (_, c) => (/[nN]/.test(c) ? " " : c));
      if (bad || !a || !b || a[0] !== b[0] || !title) invalid++;
      else
        rows.push({
          cells: [title, a[0], a[1], b[1], "Event"],
          uid: event.get("UID"),
        });
      event = undefined;
      continue;
    }
    const i = line.indexOf(":"),
      name = line.slice(0, i).split(";")[0].toUpperCase(),
      value = line.slice(i + 1);
    if (
      ["RRULE", "RDATE", "EXDATE", "RECURRENCE-ID", "BEGIN"].includes(name) ||
      (name === "STATUS" && value !== "CONFIRMED") ||
      /^DT(START|END);/i.test(line)
    )
      bad = true;
    if (["SUMMARY", "DTSTART", "DTEND", "UID"].includes(name)) {
      if (event.has(name)) bad = true;
      event.set(name, value);
    } else if (!["DTSTAMP", "CLASS"].includes(name)) ignored.add(name);
  }
  if (event) invalid++;
  return { rows, invalid, ignored: [...ignored] };
}
const validTime = (s: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
const minutes = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
const signature = (t: Task) =>
  JSON.stringify([t.title.trim().toLowerCase(), t.date, t.start, t.end]);
export function parseText(
  format: Exclude<Format, "xlsx">,
  text: string,
): Parsed {
  const s = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  if (format === "csv") return table(csv(s));
  if (format === "md") return notes(s);
  if (format === "ics") return ics(s);
  let data;
  try {
    data = JSON.parse(s);
  } catch {
    throw Error("Invalid chat JSON.");
  }
  if (
    !Array.isArray(data?.messages) ||
    !data.messages.every(
      (m: unknown) => m && typeof (m as { text: string }).text === "string",
    )
  )
    throw Error("Expected a messages array with plain text.");
  const result = notes(
    data.messages.map((m: { text: string }) => m.text).join("\n"),
  );
  result.ignored = ["Chat metadata and non-task lines"];
  return result;
}
export async function preview(
  parsed: Parsed,
  tasks: Task[],
  active: () => boolean = () => true,
): Promise<Preview> {
  const { rows, ignored } = parsed;
  if (rows.length > 1000) throw Error("Use at most 1,000 tasks.");
  const items: Candidate[] = [],
    ids = new Map(tasks.map((t) => [t.id, signature(t)])),
    keys = new Set(ids.values());
  let duplicates = 0,
    changed = 0,
    invalid = parsed.invalid;
  for (const row of rows) {
    if (!active()) throw Error("Import cancelled.");
    const [title, date, a, b, k] = row.cells.map((x) => x.trim()),
      kind = k || "Personal";
    if (
      !title ||
      title.length > 100 ||
      !validDay(date) ||
      !validTime(a) ||
      !validTime(b) ||
      a >= b ||
      !categories.includes(kind) ||
      [a, b].some(
        (x) => new Date(date + "T" + x).toTimeString().slice(0, 5) !== x,
      )
    ) {
      invalid++;
      continue;
    }
    const task: Task = {
      id: "",
      title,
      date,
      start: minutes(a),
      end: minutes(b),
      kind,
      done: !!row.done,
      locked: true,
    };
    const key = signature(task);
    if (keys.has(key)) {
      duplicates++;
      continue;
    }
    const hash = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(
        JSON.stringify([row.uid ? "ics" : "task", row.uid || key]),
      ),
    );
    task.id =
      "import-" +
      Array.from(new Uint8Array(hash), (v) =>
        v.toString(16).padStart(2, "0"),
      ).join("");
    if (ids.has(task.id)) {
      changed++;
      continue;
    }
    const clashes = (t: Task) =>
      !task.done &&
      !t.done &&
      t.date === date &&
      t.start < task.end &&
      task.start < t.end;
    let overlap = tasks.some(clashes);
    for (const item of items)
      if (clashes(item.task)) {
        item.overlap = true;
        overlap = true;
      }
    items.push({ task, overlap });
    keys.add(key);
    ids.set(task.id, key);
  }
  return { items, duplicates, changed, invalid, ignored };
}
