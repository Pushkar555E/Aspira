import { useState } from "react";
import { ChartColumn, ChevronLeft, ChevronRight } from "lucide-react";
import { offset, formatMinute } from "./semester";
import { summary, weekOf } from "./progress";
import type { Task, LibraryNote } from "./plan";

type Props = {
  tasks: Task[];
  day: string;
  today: string;
  visible: boolean;
  choose: (day: string) => void;
  calendar: () => void;
  saving: boolean;
  notes: LibraryNote[];
  save: (note: LibraryNote) => Promise<boolean>;
};
const dateLabel = (day: string) =>
  new Date(day + "T12:00:00Z").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
const names = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export function WeeklyReview({
  tasks,
  day,
  today,
  visible,
  choose,
  calendar,
  saving,
  notes,
  save,
}: Props) {
  const [draft, set] = useState<{ start: string; win: string; next: string }>();
  const [error, report] = useState("");
  if (!visible) return null;
  const week = weekOf(tasks, day);
  const selected = week.days.find((d) => d.date === day)!;
  const max = Math.max(1, ...week.days.map((d) => d.count));
  const delta =
    week.percent !== null && week.previous.percent !== null
      ? week.percent - week.previous.percent
      : null;
  const review = draft && weekOf(tasks, draft.start);
  const title = "Weekly review · " + draft?.start;
  const body =
    review && draft
      ? summary(review) +
        "\n\nWhat worked\n" +
        draft.win.trim() +
        "\n\nNext week\n" +
        draft.next.trim()
      : "";
  async function submit() {
    if (!draft || !review || saving || notes.length >= 300) return;
    if (
      notes.some((n) => n.title === title) &&
      !confirm("There is already a review for this week. Save a separate copy?")
    )
      return;
    if (
      await save({
        id: crypto.randomUUID(),
        title,
        body,
        checks: [],
        template: false,
      })
    ) {
      set(undefined);
      report("");
    } else
      report(
        "Unable to save. Your draft remains here. Check for changes and try again.",
      );
  }
  return (
    <div className="weekly memory">
      <section className="card">
        <h2>
          <ChartColumn />
          Weekly progress
        </h2>
        <div className="week-nav">
          <button
            aria-label="Previous week"
            onClick={() => choose(offset(day, -7))}
          >
            <ChevronLeft />
          </button>
          <strong aria-live="polite">
            {dateLabel(week.start)} – {dateLabel(week.end)}
          </strong>
          <button aria-label="Next week" onClick={() => choose(offset(day, 7))}>
            <ChevronRight />
          </button>
          <button onClick={() => choose(today)}>This week</button>
        </div>
        <div className="week-stats">
          <div>
            <strong>{week.percent === null ? "—" : week.percent + "%"}</strong>
            {week.done} of {week.count} tasks done
          </div>
          <div>
            <strong>{week.count - week.done}</strong>Open tasks
          </div>
          <div>
            <strong>{week.completed} min</strong>of {week.planned} scheduled
            minutes
          </div>
        </div>
        <p>
          {week.count === 0
            ? "No tasks scheduled this week."
            : delta === null
              ? "No scheduled tasks last week to compare."
              : delta === 0
                ? "Same completion rate as last week."
                : Math.abs(delta) +
                  " percentage " +
                  (Math.abs(delta) === 1 ? "point" : "points") +
                  (delta > 0 ? " above" : " below") +
                  " last week’s completion rate."}
        </p>
        <h3>Daily progress</h3>
        <p>
          Select a day to see its tasks. Each bar shows completed tasks out of
          all scheduled tasks.
        </p>
        <div className="week-chart">
          {week.days.map((d, i) => (
            <button
              key={d.date}
              aria-pressed={d.date === day}
              aria-describedby={"day-detail-" + i}
              onClick={() => choose(d.date)}
            >
              <span>{names[i]}</span>
              <span className="week-track">
                <span
                  style={
                    {
                      "--length": (100 * d.count) / max + "%",
                    } as React.CSSProperties
                  }
                />
                <b
                  style={
                    {
                      "--length": (100 * d.done) / max + "%",
                    } as React.CSSProperties
                  }
                />
              </span>
              <span>
                {d.done}/{d.count}
              </span>
            </button>
          ))}
        </div>
        {week.days.map((d, i) => (
          <span hidden key={d.date} id={"day-detail-" + i}>
            {dateLabel(d.date)}, {d.done} of {d.count} tasks completed
          </span>
        ))}
        <small>
          Totals use scheduled dates and durations. Aspira does not measure time
          spent. Overlapping blocks count separately.
        </small>
      </section>
      <section className="card">
        <div className="event-actions">
          <h3>{dateLabel(day)}</h3>
          <button onClick={calendar}>Open in Calendar</button>
        </div>
        <p>
          {selected.percent === null
            ? "No tasks scheduled"
            : selected.done +
              " of " +
              selected.count +
              " completed (" +
              selected.percent +
              "%)"}
        </p>
        {week.rows
          .filter((t) => t.date === day)
          .map((t) => (
            <div key={t.id} className="week-line">
              <span>
                {formatMinute(t.start)} · {t.title}
              </span>
              <strong>{t.done ? "Done" : "Open"}</strong>
            </div>
          ))}
        {!!week.kinds.length && (
          <>
            <h3>Week by category</h3>
            {week.kinds.map((k) => (
              <div className="week-line" key={k.kind}>
                <span>
                  {k.kind} · {k.done}/{k.count}
                </span>
                <progress
                  aria-label={k.kind + " completion"}
                  value={k.done}
                  max={k.count}
                />
              </div>
            ))}
          </>
        )}
      </section>
      <section className="card semester">
        <h2>Weekly review</h2>
        {draft && review ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <p>
              Review for {dateLabel(draft.start)}. Your draft stays here when
              you change weeks. Save before reloading or switching workspaces.
            </p>
            <pre>{summary(review)}</pre>
            <label>
              What worked?
              <textarea
                rows={3}
                maxLength={2000}
                value={draft.win}
                onChange={(e) => set({ ...draft, win: e.target.value })}
              />
            </label>
            <label>
              What will you try next week?
              <textarea
                rows={3}
                maxLength={2000}
                value={draft.next}
                onChange={(e) => set({ ...draft, next: e.target.value })}
              />
            </label>
            <p>
              The summary and your reflections will be saved as a Library note.
              Private sync includes notes when enabled.
            </p>
            {notes.length >= 300 && (
              <p role="alert">
                Library full. Back up your notes before making space.
              </p>
            )}
            {error && <p role="alert">{error}</p>}
            <div className="event-actions">
              <button
                className="primary"
                disabled={saving || notes.length >= 300}
              >
                Save to Library
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  if (
                    (!draft.win && !draft.next) ||
                    confirm("Discard this review draft?")
                  ) {
                    set(undefined);
                    report("");
                  }
                }}
              >
                Discard draft
              </button>
            </div>
          </form>
        ) : (
          <>
            <p>Capture this week’s totals and decide what to carry forward.</p>
            <button
              className="primary"
              onClick={() => set({ start: week.start, win: "", next: "" })}
            >
              Review this week
            </button>
          </>
        )}
      </section>
    </div>
  );
}
