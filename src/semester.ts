import { classesOn } from "./learner.ts";
import { base, workload, type Plan, type Task, type Clock } from "./plan.ts";
import { validDay } from "./storage.ts";

export type Source = { name: string; page: number; digest: string };
export type Topic = { title: string; minutes: number; source?: Source };
export type Term = {
  title: string;
  first: string;
  exam: string;
  days: number[];
  reserve: number;
  topics: Topic[];
  ordered: boolean;
  daily?: number;
};
export function offset(day: string, n: number) {
  const date = new Date(day + "T12:00:00Z");
  date.setUTCDate(date.getUTCDate() + n);
  return date.toISOString().slice(0, 10);
}
export function monday(day: string) {
  return offset(day, -((new Date(day + "T12:00:00Z").getUTCDay() + 6) % 7));
}
export const formatMinute = (n: number) =>
  [Math.floor(n / 60), n % 60].map((v) => String(v).padStart(2, "0")).join(":");
type Slot = { date: string; start: number; end: number };
export type Block = Slot & { topic: number };
export function schedule(plan: Plan, term: Term, now: Clock) {
  const { first, exam, days, topics, reserve } = term;
  if (
    !validDay(first) ||
    !validDay(exam) ||
    first < now.day ||
    exam <= first ||
    Date.parse(exam) - Date.parse(first) > 366 * 86400000
  )
    throw Error(
      "Choose a start on or after today and an exam 1–366 days later.",
    );
  if (!term.title.trim() || term.title.length > 80 || !days.length)
    throw Error("Enter a course name and select study days.");
  if (!Number.isInteger(reserve) || reserve < 0 || reserve > 10080)
    throw Error("Enter 0–10,080 whole revision minutes.");
  if (
    !topics.length ||
    topics.some(
      (t) =>
        !t.title.trim() ||
        t.title.length > 100 ||
        !Number.isInteger(t.minutes) ||
        t.minutes < 1 ||
        t.minutes > 1440,
    )
  )
    throw Error(
      "Review at least one topic. Use up to 100 characters and 1–1,440 whole minutes per topic.",
    );
  const s = plan.settings ?? base;
  const daily = term.daily ?? s.limit;
  if (!Number.isInteger(daily) || daily < 1 || daily > 1440)
    throw Error("Use 1–1,440 whole course minutes per day.");
  const slots: Slot[] = [];
  for (let date = first; date < exam; date = offset(date, 1)) {
    if (!days.includes(new Date(date + "T12:00:00Z").getUTCDay())) continue;
    const existing = plan.tasks
      .filter((t) => t.date === date)
      .sort((a, b) => a.start - b.start);
    let left = Math.min(daily, s.limit - workload(existing, date));
    let cursor = Math.max(s.start, date === now.day ? now.minute + 1 : 0);
    const gap = (end: number) => {
      const length = Math.min(left, Math.min(end, s.end) - cursor);
      if (length > 0) {
        slots.push({ date, start: cursor, end: cursor + length });
        left -= length;
      }
    };
    for (const t of [...existing, ...classesOn(s, date)].sort(
      (a, b) => a.start - b.start,
    )) {
      gap(t.start);
      cursor = Math.max(cursor, t.end + (t.kind === "Event" ? 60 : 0));
    }
    gap(s.end);
  }
  const available = slots.reduce((n, x) => n + x.end - x.start, 0);
  const required = topics.reduce((n, t) => n + t.minutes, reserve);
  const blocks: Block[] = [];
  let remaining = reserve;
  // Protect revision first, working backwards from the last available slot.
  for (let i = slots.length - 1; i >= 0 && remaining; i--) {
    const slot = slots[i],
      used = Math.min(remaining, slot.end - slot.start);
    blocks.push({ ...slot, start: slot.end - used, topic: -1 });
    slot.end -= used;
    remaining -= used;
  }
  const pending: number[] = [];
  let index = 0;
  topics.forEach((topic, i) => {
    let need = topic.minutes;
    while (need > 0 && index < slots.length) {
      const slot = slots[index],
        used = Math.min(need, slot.end - slot.start);
      if (used) blocks.push({ ...slot, end: slot.start + used, topic: i });
      need -= used;
      slot.start += used;
      if (slot.start === slot.end) index++;
    }
    pending.push(need);
  });
  blocks.sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start);
  return {
    rev: plan.rev,
    blocks,
    required,
    available,
    shortfall: Math.max(0, required - available),
    pending,
    revisionMissing: remaining,
  };
}
export function materialize(
  plan: Plan,
  term: Term,
  proposal: ReturnType<typeof schedule>,
  id: () => string,
) {
  if (
    plan.rev !== proposal.rev ||
    proposal.shortfall ||
    !proposal.blocks.length
  )
    throw Error("Review the plan again.");
  const settings = plan.settings ?? base;
  const goal = {
    id: id(),
    title: term.title,
    due: offset(term.exam, -1),
    milestones: term.reserve ? ["Coursework", "Revision"] : ["Coursework"],
  };
  let last: string | undefined;
  const added = proposal.blocks.map(({ topic, ...slot }): Task => {
    const row = term.topics[topic];
    const task: Task = {
      ...slot,
      id: id(),
      title: row?.title ?? "Revise " + term.title,
      kind: "Study",
      goal: goal.id,
      milestone: row ? "Coursework" : "Revision",
      source: row?.source,
      after: term.ordered ? last : undefined,
      done: false,
      locked: false,
      due: goal.due,
    };
    last = task.id;
    return task;
  });
  return {
    tasks: [...plan.tasks, ...added],
    settings: { ...settings, goals: [...settings.goals, goal] },
  };
}
