import { personal, words, duringClass } from "./learner.ts";
import { expired, eventBlock, statusLabel, localInstant } from "./discovery.ts";
import {
  base,
  conflicts,
  duration,
  late,
  ordered,
  workload,
  type Clock,
  type Plan,
  type Task,
} from "./plan.ts";
import { offset, formatMinute } from "./semester.ts";
import { validDay } from "./storage.ts";

export type Mode = "Study" | "Discover";
import {
  active,
  defaults,
  validPreferences,
  type Preferences,
} from "./preferences.ts";
export { active, defaults, validPreferences, type Preferences };
export type Answer = {
  text: string;
  items?: string[];
  next?: Task[];
  preference?: Preferences;
  auto?: boolean;
};
export function describe(t: Task) {
  return (
    t.title +
    " · " +
    t.date +
    " · " +
    formatMinute(t.start) +
    "–" +
    formatMinute(t.end) +
    (t.done ? " · Done" : "") +
    (t.locked ? " · Fixed" : "") +
    (t.remind !== undefined ? " · Reminder " + t.remind + " min before" : "")
  );
}
export function reminderAt(t: Task) {
  if (t.done || t.remind === undefined) return;
  const when = new Date(t.date + "T" + formatMinute(t.start) + ":00");
  return new Date(when.getTime() - t.remind * 60000);
}
function parseTime(value: string) {
  const match = /^(\d{1,2})(?::([0-5]\d))?\s*(am|pm)?$/i.exec(value.trim());
  if (!match) return -1;
  const h = Number(match[1]),
    m = Number(match[2] ?? 0);
  if (match[3])
    return h < 1 || h > 12
      ? -1
      : ((h % 12) + (match[3].toLowerCase() === "pm" ? 12 : 0)) * 60 + m;
  return h > 23 || !match[2] ? -1 : h * 60 + m;
}
function fits(task: Task, tasks: Task[], plan: Plan, now: Clock) {
  const s = plan.settings ?? base;
  if (
    task.date < now.day ||
    (task.date === now.day && task.start < now.minute) ||
    duringClass(s, task) ||
    task.start < s.start ||
    task.end > s.end ||
    late(task, s) ||
    !ordered(task, tasks)
  )
    return false;
  const others = tasks.filter((t) => t.id !== task.id && t.date === task.date);
  return (
    workload(others, task.date) + duration(task) <= s.limit &&
    !others.some(
      (t) =>
        task.start < t.end + (t.kind === "Event" ? 60 : 0) &&
        t.start < task.end + (task.kind === "Event" ? 60 : 0),
    )
  );
}
function shorten(plan: Plan, now: Clock, limit: number): Answer {
  if (limit < 1 || limit > 1440) return { text: "Use 1–1,440 minutes." };
  const s = plan.settings ?? base;
  const open = plan.tasks
    .filter((t) => t.date === now.day && !t.done)
    .sort((a, b) => a.start - b.start);
  const fixed = open.filter(
    (t) =>
      t.locked ||
      t.kind === "Event" ||
      (t.start <= now.minute && t.end > now.minute),
  );
  let left = limit - fixed.reduce((n, t) => n + duration(t), 0);
  if (left < 0)
    return {
      text:
        "Fixed or active blocks exceed your remaining time by " +
        -left +
        " min. Nothing moved.",
    };
  const overflow: Task[] = [];
  for (const t of open) {
    if (fixed.includes(t)) continue;
    if (t.start >= now.minute && duration(t) <= left) left -= duration(t);
    else overflow.push(t);
  }
  if (!overflow.length)
    return { text: "Your unfinished blocks fit. Nothing to move." };
  let next = plan.tasks.slice();
  const pending = new Set(overflow.map((t) => t.id));
  const items: string[] = [];
  while (pending.size) {
    const t = overflow.find(
      (t) => pending.has(t.id) && (!t.after || !pending.has(t.after)),
    );
    if (!t) return { text: "Check prerequisite order." };
    pending.delete(t.id);
    const others = next.filter((x) => !pending.has(x.id));
    let found: Task | undefined;
    for (let d = 1; d <= 7 && !found; d++) {
      const date = offset(now.day, d);
      for (let start = s.start; start + duration(t) <= s.end; start += 15) {
        const candidate = { ...t, date, start, end: start + duration(t) };
        if (fits(candidate, others, plan, now)) {
          found = candidate;
          break;
        }
      }
    }
    if (!found)
      return {
        text:
          "No safe slot for " +
          t.title +
          " (" +
          duration(t) +
          " min) in the next seven days. Check deadlines, capacity and prerequisites. Nothing moved.",
      };
    const moved = found;
    items.push(describe(t) + " → " + describe(moved));
    next = next.map((x) => (x.id === t.id ? moved : x));
  }
  return {
    text:
      "Keep " +
      (limit - left) +
      " min of unfinished work today. Move " +
      items.length +
      " blocks to fit your time.",
    items,
    next,
  };
}
export function respond(
  raw: string,
  mode: Mode,
  plan: Plan,
  day: string,
  now: Clock,
  newId: string,
): Answer {
  const modules = plan.settings?.modules;
  if (modules && (!modules.Assistant || !modules[mode]))
    return { text: "This module is off. Open More → Modules." };
  const q = raw
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[?]$/, "")
    .replace(/^please /i, "")
    .replace(/^mark (.+?) (?:as )?(?:done|complete)$/i, "Complete $1")
    .replace(
      /^(?:what['’]s on my (?:schedule|agenda) today|what do i have today|show my tasks today)$/i,
      "Today",
    )
    .replace(/^I only have /i, "I have ");
  const saved = plan.settings?.assistant ?? defaults,
    p = active(saved);
  const hi = p.language === "Hindi";
  const reply = (en: string, hindi: string) => (hi ? hindi : en);
  const help =
    mode === "Study"
      ? [
          "Show my day",
          "Plan my focus",
          "What's next",
          "Find Queues",
          "Add Reading tomorrow at 9 AM for 30 minutes",
          "Move Reading to 8 PM",
          "Complete Reading",
          "Reopen Reading",
          "Remind me about Reading 15 minutes before",
          "I have 30 minutes today",
          "I prefer 45 minute sessions",
        ]
      : [
          "Show events",
          "Find events about cloud",
          "I prefer events about cloud",
        ];
  const unsupported = {
    text: reply(
      "Try one of these English commands.",
      "इन अंग्रेज़ी निर्देशों में से कोई चुनें।",
    ),
    items: help,
  };
  if (/^help$/i.test(q)) return unsupported;
  const minutes =
    /^(?:I prefer|Remember I prefer) (\d{1,3})[ -]minute sessions$/i.exec(q);
  const interest =
    /^(?:I prefer|Remember I prefer) events about (.{1,60})$/i.exec(q);
  if (
    modules &&
    ((minutes && !modules.Study) || (interest && !modules.Discover))
  )
    return { text: "Enable the matching module first." };
  if (minutes || interest) {
    if (saved.paused || saved.policy === "Manual")
      return {
        text: reply(
          "Use Memory to manage preferences manually.",
          "पसंद बदलने के लिए Memory खोलें।",
        ),
      };
    const preference = {
      ...saved,
      ...(minutes ? { minutes: +minutes[1] } : { interest: interest![1] }),
    };
    if (!validPreferences(preference))
      return { text: "Use a session length of 1–240 minutes." };
    return {
      text: minutes
        ? "Use " + minutes[1] + " minutes for new assistant study tasks."
        : "Match local event titles containing “" + interest![1] + "”.",
      preference,
      auto: saved.policy === "Automatic",
    };
  }
  const all = plan.tasks
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start);
  const list = (rows: Task[], message: string): Answer => ({
    text: message,
    items: rows
      .slice(0, 30)
      .map(describe)
      .concat(
        rows.length > 30
          ? ["+" + (rows.length - 30) + " more. Open Tasks to see all."]
          : [],
      ),
  });
  if (mode === "Discover") {
    const filter = /^(?:show|find|list)(?: my)? events(?: about (.+))?$/i.exec(
      q,
    );
    if (!filter) return unsupported;
    const key = filter[1] ?? p.interest ?? "";
    const events = all.filter(
      (t) =>
        t.kind === "Event" &&
        !t.done &&
        t.date >= now.day &&
        (t.date > now.day || t.end > now.minute) &&
        t.title.toLowerCase().includes(key.toLowerCase()),
    );
    const instant = localInstant(now.day, now.minute);
    const tracked = (plan.settings?.listings ?? []).filter(
      (e) =>
        !expired(e, instant) &&
        e.title.toLowerCase().includes(key.toLowerCase()) &&
        !all.some((t) => t.id === eventBlock(e).id),
    );
    const result = list(
      events,
      reply(
        events.length + tracked.length + " upcoming local events",
        "आगामी स्थानीय कार्यक्रम " + (events.length + tracked.length),
      ) + (key ? " · " + key : ""),
    );
    result.items?.push(
      ...tracked
        .slice(0, 30)
        .map(
          (e) =>
            describe(eventBlock(e)) +
            " · " +
            e.city +
            " · " +
            e.evidence.Fee.value +
            " · " +
            statusLabel(e, instant),
        ),
    );
    return result;
  }
  if (/^plan my focus$/i.test(q)) {
    const profile = personal(plan.settings);
    const subject = words(profile?.weak)[0];
    const title = (subject || profile?.priority || profile?.ambition)
      ?.trim()
      .slice(0, 100);
    if (!title)
      return {
        text: "Add a subject or goal in More → Profile and enable personalization first.",
      };
    return focusSlot(
      plan,
      now,
      newId,
      title,
      p.minutes ?? 30,
      subject ? "your first practice subject" : "your profile goal",
    );
  }
  const selected = all.filter((t) => t.date === day);
  const find = /^find (.+)$/i.exec(q);
  if (find)
    return list(
      all.filter((t) => t.title.toLowerCase().includes(find[1].toLowerCase())),
      reply("Matching tasks", "मिलते हुए कार्य"),
    );
  if (/^(?:show )?(?:my day|agenda|today|today's tasks)$/i.test(q)) {
    const rows = /today/i.test(q)
      ? all.filter((t) => t.date === now.day)
      : selected;
    return list(
      rows,
      reply(
        rows.length + " tasks · " + rows.filter((t) => t.done).length + " done",
        rows.length + " कार्य · " + rows.filter((t) => t.done).length + " पूरे",
      ),
    );
  }
  if (/^(?:what['’]?s )?next$/i.test(q)) {
    const next = all.find(
      (t) =>
        !t.done &&
        (t.date > now.day || (t.date === now.day && t.end > now.minute)) &&
        (!t.after || all.some((x) => x.id === t.after && x.done)),
    );
    return list(
      next ? [next] : [],
      next
        ? reply("Next available task", "अगला कार्य")
        : reply("No upcoming tasks are ready.", "आगामी कार्य तैयार नहीं हैं।"),
    );
  }
  if (/^(?:show |check )?conflicts$/i.test(q)) {
    const pairs = conflicts(selected);
    return {
      text: pairs.length + " conflicts on " + day,
      items: pairs.map(([a, b]) => a.title + " / " + b.title),
    };
  }
  const short = /^I have (\d{1,4}) (?:mins?|minutes?) today$/i.exec(q);
  if (short) return shorten(plan, now, +short[1]);
  const add =
    /^(?:add|schedule) (.{1,100}?) (today|tomorrow|\d{4}-\d\d-\d\d) at (.+?)(?: for (\d{1,4}) (?:min|minutes))?$/i.exec(
      q,
    );
  const move =
    /^(?:move|reschedule) (.+?) to (?:(today|tomorrow|\d{4}-\d\d-\d\d) (?:at )?)?(.+)$/i.exec(
      q,
    );
  const status = /^(complete|reopen) (.+)$/i.exec(q);
  const remind =
    /^remind me (?:about|of) (.+) (\d{1,4}) (?:min|minutes) before$/i.exec(q);
  const remove = /^remove reminder (?:for|from) (.+)$/i.exec(q);
  if (!add && !move && !status && !remind && !remove) return unsupported;
  const target = move?.[1] ?? status?.[2] ?? remind?.[1] ?? remove?.[1];
  const exact = all.filter(
    (t) => t.title.toLowerCase() === target?.toLowerCase(),
  );
  const matches = exact.length
    ? exact
    : all.filter(
        (t) =>
          target &&
          target.length >= 3 &&
          t.title.toLowerCase().startsWith(target.toLowerCase() + " "),
      );
  if (!add && matches.length !== 1)
    return list(
      matches,
      matches.length
        ? "Several tasks match that name. Edit the right one in Tasks."
        : "No matching title found. Try Find followed by part of the title.",
    );
  const t = matches[0];
  let next: Task;
  let reason: string;
  if (status) {
    const done = status[1].toLowerCase() === "complete";
    if (t.done === done)
      return { text: "Already " + (done ? "completed." : "open.") };
    if (done && t.after && !all.find((x) => x.id === t.after)?.done)
      return { text: "Finish the prerequisite first." };
    if (!done && all.some((x) => x.after === t.id && x.done))
      return { text: "Reopen dependent tasks first." };
    next = { ...t, done };
    reason = done
      ? reply("Mark complete", "पूरा करें")
      : reply("Reopen task", "फिर से खोलें");
  } else if (remind || remove) {
    if (remind && (t.done || +remind[2] > 1440))
      return { text: "Choose an open task and 0–1,440 minutes." };
    if (remove && t.remind === undefined)
      return { text: "This task has no reminder." };
    next = { ...t, remind: remind ? +remind[2] : undefined };
    reason = remove
      ? "Remove the reminder"
      : "Show in Inbox when due. No background delivery.";
  } else {
    if (!add && (t.done || t.locked || t.kind === "Event"))
      return {
        text: "Completed, fixed and organizer blocks cannot be moved here.",
      };
    const m = add ?? move!;
    const when = m[2]?.toLowerCase();
    const date =
      when === "today"
        ? now.day
        : when === "tomorrow"
          ? offset(now.day, 1)
          : (when ?? t.date);
    const start = parseTime(m[3]);
    const length = add ? Number(add[4] ?? p.minutes ?? 30) : duration(t);
    if (!validDay(date) || start < 0 || length < 1 || start + length >= 1440)
      return {
        text: "Use a valid date, a time like 8 PM or 20:00 and a positive same-day duration.",
      };
    next = {
      ...(add
        ? {
            id: newId,
            title: add[1],
            kind: "Study",
            done: false,
            locked: false,
          }
        : t),
      date,
      start,
      end: start + length,
    };
    if (duringClass(plan.settings ?? base, next))
      return {
        text: "That overlaps your college timetable. Choose another time or review More → Profile.",
      };
    if (!fits(next, plan.tasks, plan, now))
      return {
        text: "That time is unavailable. Check the calendar window, capacity, travel, other blocks, prerequisites and deadline.",
      };
    reason = add
      ? reply("Add a study block", "पढ़ाई का समय जोड़ें")
      : reply("Move without changing duration", "अवधि बदले बिना समय बदलें");
  }
  return {
    text: reason,
    items: [(add ? "" : describe(t) + " → ") + describe(next)],
    next: add
      ? [...plan.tasks, next]
      : plan.tasks.map((x) => (x.id === t.id ? next : x)),
  };
}

export function focusSlot(
  plan: Plan,
  now: Clock,
  newId: string,
  title: string,
  length: number,
  reason: string,
): Answer {
  if (
    (plan.settings?.modules &&
      (!plan.settings.modules.Study || !plan.settings.modules.Assistant)) ||
    !Number.isInteger(length) ||
    length < 1 ||
    length > 240 ||
    !title.trim() ||
    title.length > 100
  )
    return { text: "Check the study module, title and duration." };
  const s = plan.settings ?? base;
  for (let i = 0; i < 7; i++) {
    const date = offset(now.day, i);
    const begin =
      i === 0
        ? Math.max(s.start, Math.ceil((now.minute + 1) / 15) * 15)
        : s.start;
    for (let start = begin; start + length <= s.end; start += 15) {
      const t: Task = {
        id: newId,
        title,
        date,
        start,
        end: start + length,
        done: false,
        locked: false,
        kind: "Study",
      };
      if (fits(t, plan.tasks, plan, now))
        return {
          text:
            "First available " +
            length +
            " minutes for " +
            reason +
            ". Checked classes, calendar and capacity.",
          items: [describe(t)],
          next: [...plan.tasks, t],
        };
    }
  }
  return {
    text: "No free slot for that focus in the next seven days. Review class times and capacity.",
  };
}
