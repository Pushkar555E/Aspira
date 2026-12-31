import { useState } from "react";
import { Target, CalendarClock } from "lucide-react";
import {
  duration,
  workload,
  type Goal,
  type Settings,
  type Task,
  type catchUp,
} from "./plan";

export function Goals({
  goals,
  tasks,
  edit,
  add,
  open,
}: {
  goals: Goal[];
  tasks: Task[];
  edit: (g?: Goal) => void;
  add: (g: Goal) => void;
  open: (t: Task) => void;
}) {
  return (
    <section className="goals">
      <div className="row">
        <h2>
          <Target />
          Your goals
        </h2>
        <button className="primary" onClick={() => edit()}>
          New goal
        </button>
      </div>
      {!goals.length && (
        <div className="card empty">
          <h2>What would you like to finish?</h2>
          <p>
            Create a goal, add milestones and link tasks as you schedule them.
          </p>
        </div>
      )}
      {goals.map((g) => {
        const linked = tasks.filter((t) => t.goal === g.id),
          done = linked.filter((t) => t.done).length;
        const percent = linked.length
          ? Math.round((done * 100) / linked.length)
          : 0;
        return (
          <article className="card goal" key={g.id}>
            <div className="row">
              <h2>{g.title}</h2>
              <button onClick={() => edit(g)}>Edit goal</button>
            </div>
            <small>
              {g.due ? "Due " + g.due + " · " : ""}
              {done} of {linked.length} tasks · {percent}%
            </small>
            <progress
              aria-label={g.title + " progress"}
              max="100"
              value={percent}
            />
            {[...g.milestones, ""].map((m) => {
              const items = linked.filter((t) => (t.milestone ?? "") === m);
              if (!m && !items.length) return null;
              return (
                <section key={m} className="milestone">
                  <strong>
                    {m || "Other tasks"} · {items.filter((t) => t.done).length}/
                    {items.length}
                  </strong>
                  {items.map((t) => (
                    <button key={t.id} onClick={() => open(t)}>
                      {t.done ? "✓ " : ""}
                      {t.title}
                      <small>{t.date}</small>
                    </button>
                  ))}
                </section>
              );
            })}
            <button className="selected" onClick={() => add(g)}>
              Add linked task
            </button>
          </article>
        );
      })}
    </section>
  );
}
export function GoalForm({
  suggestion,
  goal,
  save,
  remove,
}: {
  suggestion?: string;
  goal?: Goal;
  save: (g: Goal) => void;
  remove: () => void;
}) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const get = (k: string) => String(data.get(k)).trim();
        save({
          id: goal?.id ?? crypto.randomUUID(),
          title: get("title"),
          due: get("due") || undefined,
          milestones: get("milestones")
            .split("\n")
            .map((m) => m.trim())
            .filter(Boolean),
        });
      }}
    >
      <label>
        Goal name
        <input
          name="title"
          required
          maxLength={100}
          defaultValue={goal?.title ?? suggestion}
        />
      </label>
      <label>
        Target date
        <input name="due" type="date" defaultValue={goal?.due} />
      </label>
      <label>
        Milestones, one per line
        <textarea
          name="milestones"
          rows={4}
          placeholder="Read the chapter&#10;Solve practice problems"
          defaultValue={goal?.milestones.join("\n")}
        />
      </label>
      <div className="row">
        {goal && (
          <button className="danger" type="button" onClick={remove}>
            Delete goal
          </button>
        )}
        <button className="primary">Save goal</button>
      </div>
    </form>
  );
}
export function Links({
  settings,
  tasks,
  task,
  initial,
}: {
  settings: Settings;
  tasks: Task[];
  task?: Task;
  initial?: string;
}) {
  const [id, setId] = useState(task?.goal ?? initial ?? "");
  const goal = settings.goals.find((g) => g.id === id);
  return (
    <>
      <label>
        Goal
        <select name="goal" value={id} onChange={(e) => setId(e.target.value)}>
          <option value="">No goal</option>
          {settings.goals.map((g) => (
            <option key={g.id} value={g.id}>
              {g.title}
            </option>
          ))}
        </select>
      </label>
      {!!goal?.milestones.length && (
        <label>
          Milestone
          <select
            name="milestone"
            key={id}
            defaultValue={id === task?.goal ? task.milestone : ""}
          >
            <option value="">None</option>
            {goal.milestones.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
      )}
      <label>
        Due date
        <input type="date" name="due" defaultValue={task?.due} />
      </label>
      <label>
        Prerequisite
        <select name="after" defaultValue={task?.after}>
          <option value="">None</option>
          {tasks
            .filter((t) => t.id !== task?.id)
            .map((t) => (
              <option value={t.id} key={t.id}>
                {t.title} · {t.date}
              </option>
            ))}
        </select>
      </label>
    </>
  );
}
const clock = (n: number) =>
  [Math.floor(n / 60), n % 60].map((x) => String(x).padStart(2, "0")).join(":");
export function Capacity({
  s,
  tasks,
  day,
  date,
  edit,
  review,
  count,
}: {
  s: Settings;
  tasks: Task[];
  day: string;
  date: (d: string) => void;
  edit: () => void;
  review: () => void;
  count: number;
}) {
  const total = workload(tasks, day);
  return (
    <section className="card capacity">
      <div>
        <h2>
          <CalendarClock />
          Daily capacity
        </h2>
        <p>
          {total} of {s.limit} min ·{" "}
          {total > s.limit
            ? total - s.limit + " min over capacity"
            : s.limit - total + " min left"}
        </p>
        <small>
          {clock(s.start)} – {clock(s.end)} ·{" "}
          {Intl.DateTimeFormat().resolvedOptions().timeZone}
        </small>
      </div>
      <div>
        <input
          aria-label="Jump to date"
          type="date"
          value={day}
          onChange={(e) => {
            if (e.target.value) date(e.target.value);
          }}
        />
        <button onClick={edit}>Edit capacity</button>
        {count > 0 && (
          <button className="selected" onClick={review}>
            Review missed ({count})
          </button>
        )}
      </div>
    </section>
  );
}
export function Limits({
  s,
  save,
}: {
  s: Settings;
  save: (next: Settings) => void;
}) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const minutes = (field: string) => {
          const [h, m] = String(data.get(field)).split(":").map(Number);
          return h * 60 + m;
        };
        save({
          ...s,
          limit: Number(data.get("limit")),
          start: minutes("start"),
          end: minutes("end"),
        });
      }}
    >
      <p>
        Applies every day in this workspace. All scheduled minutes count,
        including fixed and completed tasks. Existing blocks stay in place.
      </p>
      <label>
        Daily limit in minutes
        <input
          type="number"
          name="limit"
          required
          min={1}
          max={1440}
          defaultValue={s.limit}
        />
      </label>
      <div className="times">
        {(["start", "end"] as const).map((k) => (
          <label key={k}>
            {k === "start" ? "Earliest start" : "Latest end"}
            <input required type="time" name={k} defaultValue={clock(s[k])} />
          </label>
        ))}
      </div>
      <button className="primary">Save capacity</button>
    </form>
  );
}
export function Preview({
  preview,
  apply,
  cancel,
}: {
  preview: ReturnType<typeof catchUp>;
  apply: () => void;
  cancel: () => void;
}) {
  const { moves, skipped, day } = preview;
  return (
    <>
      <p>
        Move unfinished blocks that have ended to {day}. Earlier deadlines come
        first. Fixed blocks stay in place.
      </p>
      {moves.map(({ from, to }) => (
        <div className="milestone" key={from.id}>
          <strong>
            {from.title} · {duration(from)} min
          </strong>
          <small>
            {from.date} · {clock(from.start)} – {clock(from.end)}
          </small>
          <b>
            → {to.date} · {clock(to.start)} – {clock(to.end)}
          </b>
        </div>
      ))}
      {!!skipped.length && (
        <>
          <p>
            {skipped.reduce((n, x) => n + duration(x.task), 0)} min left on the
            original schedule
          </p>
          {skipped.map((x) => (
            <p key={x.task.id}>
              {x.task.title} · {duration(x.task)} min · {x.reason}
            </p>
          ))}
        </>
      )}
      <div className="row">
        <button onClick={cancel}>Cancel</button>
        {!!moves.length && (
          <button className="primary" onClick={apply}>
            Apply changes
          </button>
        )}
      </div>
    </>
  );
}
