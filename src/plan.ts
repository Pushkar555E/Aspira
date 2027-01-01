import { duringClass, type Learner } from "./learner.ts";
import type { Modules } from "./modules";
import type { Alerts } from "./alerts";
import type { Listing } from "./discovery";
import type { Preferences } from "./assistant";
import type { Source } from "./semester";
export type Task = {
  id: string;
  title: string;
  date: string;
  start: number;
  end: number;
  kind: string;
  done: boolean;
  locked: boolean;
  due?: string;
  goal?: string;
  milestone?: string;
  after?: string;
  source?: Source;
  remind?: number;
};
export type Goal = {
  id: string;
  title: string;
  due?: string;
  milestones: string[];
};
export type LibraryNote = {
  id: string;
  title: string;
  body: string;
  template: boolean;
  checks: { text: string; done: boolean }[];
  taskId?: string;
  source?: Source;
};
export type Settings = {
  notes?: LibraryNote[];
  goals: Goal[];
  assistant?: Preferences;
  modules?: Modules;
  learner?: Learner;
  alerts?: Alerts;
  listings?: Listing[];
  limit: number;
  start: number;
  end: number;
};
export const base: Settings = { goals: [], limit: 480, start: 480, end: 1320 };
export type Plan = {
  rev: number;
  tasks: Task[];
  previous?: Task[];
  settings?: Settings;
  previousSettings?: Settings;
};
export function conflicts(tasks: Task[]) {
  const pairs: Task[][] = [];
  const active = tasks.filter((t) => !t.done);
  for (const [i, a] of active.entries())
    for (const b of active.slice(i + 1))
      if (a.date === b.date && a.start < b.end && b.start < a.end)
        pairs.push(a.locked ? [b, a] : [a, b]);
  return pairs;
}
export function propose(
  tasks: Task[],
  a: Task,
  b: Task,
  settings: Settings = base,
) {
  if (
    a.locked ||
    a.done ||
    late(a, settings) ||
    workload(tasks, a.date) > settings.limit
  )
    return null;
  const length = a.end - a.start;
  // Preserve the travel buffer and the workspace scheduling window.
  for (
    let start = Math.max(
      settings.start,
      a.end,
      b.end + (b.kind === "Event" ? 60 : 0),
    );
    start + length <= settings.end;
    start += 15
  ) {
    const candidate = { ...a, start, end: start + length };
    if (
      !duringClass(settings, candidate) &&
      ordered(candidate, tasks) &&
      !tasks.some(
        (t) =>
          t.id !== a.id &&
          t.date === a.date &&
          start < t.end + (t.kind === "Event" ? 60 : 0) &&
          t.start < candidate.end,
      )
    )
      return candidate;
  }
  return null;
}
export function change(
  plan: Plan,
  expected: number,
  tasks: Task[] | undefined,
  settings = plan.settings ?? base,
): Plan {
  if (expected !== plan.rev || !tasks)
    throw Error("Plan changed. Reopen the action.");
  const undo = tasks === plan.previous;
  return {
    settings: undo ? (plan.previousSettings ?? base) : settings,
    previousSettings: undo ? undefined : (plan.settings ?? base),
    rev: plan.rev + 1,
    tasks,
    previous: tasks === plan.previous ? undefined : plan.tasks,
  };
}
export function sample(date: string): Task[] {
  return [
    ["Plan the day", 480, 510, "Personal"],
    ["Arrays and strings", 540, 600, "Study"],
    ["Build a portfolio page", 660, 735, "Project"],
    ["Revise linked lists", 900, 945, "Study"],
    ["Queues practice", 1080, 1140, "Study"],
    ["Kolkata Cloud Meetup", 1080, 1140, "Event"],
  ].map(([title, start, end, kind], i) => ({
    id: String(i),
    title: String(title),
    start: +start,
    end: +end,
    kind: String(kind),
    date,
    done: i < 2,
    locked: i === 5,
  }));
}

export function deadline(t: Task, s: Settings) {
  const goal = s.goals.find((g) => g.id === t.goal);
  return [t.due, goal?.due].filter((d): d is string => !!d).sort()[0];
}
export const late = (t: Task, s: Settings) =>
  t.date > (deadline(t, s) ?? "9999-12-31");
const before = (a: Task, b: Task) =>
  a.date < b.date || (a.date === b.date && a.end <= b.start);
export function ordered(t: Task, tasks: Task[]) {
  return tasks.every(
    (x) =>
      (!t.after || t.after !== x.id || x.done || before(x, t)) &&
      (!x.after || x.after !== t.id || x.done || before(t, x)),
  );
}
export function acyclic(tasks: Task[]) {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const visited = new Set<string>();
  for (const t of tasks) {
    const chain = new Set<string>();
    let current: Task | undefined = t;
    while (current?.after && !visited.has(current.id)) {
      if (chain.has(current.id)) return false;
      chain.add(current.id);
      current = byId.get(current.after);
      if (!current) return false;
    }
    for (const id of chain) visited.add(id);
  }
  return true;
}
export const duration = (t: Task) => t.end - t.start;
export const workload = (tasks: Task[], day: string) =>
  tasks.reduce((sum, t) => sum + (t.date === day ? duration(t) : 0), 0);
export type Clock = { day: string; minute: number };
export const missed = (t: Task, now: Clock) =>
  !t.done && (t.date < now.day || (t.date === now.day && t.end <= now.minute));
export function catchUp(plan: Plan, day: string, now: Clock) {
  const s = plan.settings ?? base;
  const remaining = plan.tasks
    .filter((t) => missed(t, now))
    .sort(
      (a, b) =>
        (deadline(a, s) ?? "9999").localeCompare(deadline(b, s) ?? "9999") ||
        a.date.localeCompare(b.date) ||
        a.start - b.start,
    );
  const moves: { from: Task; to: Task }[] = [];
  const skipped: { task: Task; reason: string }[] = [];
  let tasks = plan.tasks;
  const failed = new Set<string>();
  const waiting = new Set(remaining.map((t) => t.id));
  while (remaining.length) {
    const i = remaining.findIndex((t) => !t.after || !waiting.has(t.after));
    if (i === -1) throw Error("Circular dependency");
    const [task] = remaining.splice(i, 1);
    waiting.delete(task.id);
    const others = tasks.filter((x) => x.id !== task.id);
    const length = duration(task);
    const excess = workload(others, day) + length - s.limit;
    let reason = task.locked
      ? "Fixed time"
      : day < now.day
        ? "Choose today or later"
        : late({ ...task, date: day }, s)
          ? "Past deadline"
          : task.after && failed.has(task.after)
            ? "Prerequisite missed"
            : excess > 0
              ? excess + " min over capacity"
              : "";
    if (!reason) {
      const constraints = others.filter((x) => !waiting.has(x.id) || x.locked);
      const earliest = Math.max(s.start, day === now.day ? now.minute : 0);
      for (
        let start = Math.ceil(earliest / 15) * 15;
        start + length <= s.end;
        start += 15
      ) {
        const candidate = { ...task, date: day, start, end: start + length };
        if (
          duringClass(s, candidate) ||
          !ordered(candidate, constraints) ||
          others.some(
            (t) =>
              t.date === day &&
              t.start < candidate.end &&
              start < t.end + (t.kind === "Event" ? 60 : 0),
          )
        )
          continue;
        moves.push({ from: task, to: candidate });
        tasks = tasks.map((t) => (t.id === task.id ? candidate : t));
        break;
      }
      if (tasks.find((t) => t.id === task.id) !== task) continue;
      reason = "No free slot in dependency order";
    }
    failed.add(task.id);
    skipped.push({ task, reason });
  }
  // A missed successor may have failed to fit. Keep its prerequisite in place
  // too if moving it would reverse their order.
  for (let i = moves.length - 1; i >= 0; i--) {
    const { from, to } = moves[i];
    if (!ordered(to, tasks)) {
      moves.splice(i, 1);
      tasks = tasks.map((t) => (t.id === from.id ? from : t));
      skipped.push({
        task: from,
        reason: "Dependent task cannot follow this move",
      });
    }
  }
  return { moves, skipped, tasks, rev: plan.rev, day };
}
