import { monday, offset } from "./semester.ts";
import type { Task } from "./plan.ts";

export function totals(tasks: Task[]) {
  const done = tasks.filter((t) => t.done);
  const minutes = (list: Task[]) =>
    list.reduce((sum, t) => sum + t.end - t.start, 0);
  return {
    count: tasks.length,
    done: done.length,
    percent: tasks.length
      ? Math.round((100 * done.length) / tasks.length)
      : null,
    planned: minutes(tasks),
    completed: minutes(done),
  };
}
export function weekOf(tasks: Task[], day: string) {
  const start = monday(day),
    end = offset(start, 6);
  const rows = tasks.filter((t) => t.date >= start && t.date <= end);
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = offset(start, i),
      list = rows.filter((t) => t.date === date);
    return { date, ...totals(list) };
  });
  const kinds = Array.from(new Set(rows.map((t) => t.kind)))
    .sort()
    .map((kind) => ({ kind, ...totals(rows.filter((t) => t.kind === kind)) }));
  const previousStart = offset(start, -7);
  const previous = totals(
    tasks.filter((t) => t.date >= previousStart && t.date < start),
  );
  return { start, end, days, kinds, rows, previous, ...totals(rows) };
}
export function streaks(tasks: Task[], today: string) {
  const dates = [
    ...new Set(
      tasks.filter((t) => t.done && t.date <= today).map((t) => t.date),
    ),
  ].sort();
  let best = 0,
    run = 0;
  for (let i = 0; i < dates.length; i++) {
    run = i > 0 && offset(dates[i - 1], 1) === dates[i] ? run + 1 : 1;
    best = Math.max(best, run);
  }
  const last = dates.at(-1);
  return {
    best,
    current: last && last >= offset(today, -1) ? run : 0,
    active: dates.length,
  };
}
export function summary(week: ReturnType<typeof weekOf>) {
  return [
    week.start + " – " + week.end,
    week.count
      ? week.done +
        " of " +
        week.count +
        " tasks marked complete (" +
        week.percent +
        "%)"
      : "No tasks scheduled",
    week.completed +
      " of " +
      week.planned +
      " scheduled minutes in completed tasks",
    ...week.kinds.map(
      (k) => k.kind + " · " + k.done + "/" + k.count + " completed",
    ),
  ].join("\n");
}
