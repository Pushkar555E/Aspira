import { notices, localInstant, current, type Listing } from "./discovery.ts";
import type { Task } from "./plan.ts";
import { availableAt, type Quiet } from "./alerts.ts";

export function dueReminders(
  tasks: Task[],
  rows: Listing[],
  now: number,
  since: number,
  quiet: Quiet,
) {
  if (availableAt(quiet, now) > now) return [];
  const result: { key: string; kind: string }[] = [];
  for (const t of tasks) {
    if (t.done) continue;
    const start = localInstant(t.date, t.start),
      end = localInstant(t.date, t.end);
    if (t.remind !== undefined) {
      const at = start - t.remind * 60000;
      if (at >= since && at <= now && now < end)
        result.push({
          key: JSON.stringify(["task", t.id, start, at]),
          kind: "task reminder",
        });
    }
    if (
      t.kind === "Study" &&
      end >= since &&
      end <= now &&
      now - end < 86400000
    )
      result.push({
        key: JSON.stringify(["missed", t.id, end]),
        kind: "unfinished study session",
      });
  }
  for (const { event: e, at, index, read } of notices(rows, now)) {
    if (
      read ||
      e.sample ||
      at < since ||
      at > now ||
      (e.deadline && now >= e.deadline)
    )
      continue;
    if (
      index >= 0 &&
      (!e.watch ||
        current(e) !== "Open" ||
        index !== e.history.length - 1 ||
        now - at >= 3600000)
    )
      continue;
    result.push({
      key: JSON.stringify(["event", e.id, index, at]),
      kind: index === -1 ? "registration deadline" : "registration update",
    });
  }
  return result;
}
