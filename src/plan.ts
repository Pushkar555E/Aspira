export type Task = {
  id: string;
  title: string;
  date: string;
  start: number;
  end: number;
  kind: string;
  done: boolean;
  locked: boolean;
};
export type Plan = { rev: number; tasks: Task[]; previous?: Task[] };
export function conflicts(tasks: Task[]) {
  const pairs: Task[][] = [];
  const active = tasks.filter((t) => !t.done);
  for (const [i, a] of active.entries())
    for (const b of active.slice(i + 1))
      if (a.date === b.date && a.start < b.end && b.start < a.end)
        pairs.push(a.locked ? [b, a] : [a, b]);
  return pairs;
}
export function propose(tasks: Task[], a: Task, b: Task) {
  if (a.locked) return null;
  const length = a.end - a.start;
  // Keep a one-hour travel buffer after an event. Finish by 10 PM.
  for (
    let start = Math.max(a.end, b.end + (b.kind === "Event" ? 60 : 0));
    start + length <= 1320;
    start += 15
  ) {
    const candidate = { ...a, start, end: start + length };
    if (
      !tasks.some(
        (t) =>
          t.id !== a.id &&
          t.date === a.date &&
          start < t.end &&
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
): Plan {
  if (expected !== plan.rev || !tasks)
    throw Error("Plan changed. Reopen the action.");
  return {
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
