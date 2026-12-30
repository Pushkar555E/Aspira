import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Bell,
  ListChecks,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  Sun,
  Moon,
  Monitor,
  Undo2,
  TriangleAlert,
  ArrowRight,
  Check,
  LockKeyhole,
  Clock3,
  Download,
  X,
  Trash2,
  CheckCircle2,
  PanelLeft,
  BookOpen,
  CalendarCheck,
  HardDrive,
} from "lucide-react";
import {
  sample,
  conflicts,
  change,
  propose,
  type Task,
  type Plan,
} from "./plan";
import { Navigation, Panel, currentView, type View } from "./navigation";
import tram from "./tram.png";
import "./style.css";

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) =>
  d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const today = iso(new Date());
const shift = (day: string, n: number) => {
  const d = new Date(day + "T12:00");
  d.setDate(d.getDate() + n);
  return iso(d);
};
const label = (
  day: string,
  options: Intl.DateTimeFormatOptions = {
    weekday: "long",
    month: "long",
    day: "numeric",
  },
) => new Date(day + "T12:00").toLocaleDateString("en-US", options);
const clock = (n: number) => pad(Math.floor(n / 60)) + ":" + pad(n % 60);
const time = (n: number) =>
  (Math.floor(n / 60) % 12 || 12) +
  ":" +
  pad(n % 60) +
  (n < 720 ? " AM" : " PM");
const minutes = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
const prefix = "aspira.v1.";
function read(k: string) {
  try {
    return localStorage.getItem(prefix + k);
  } catch {
    return null;
  }
}
function save(k: string, v: string) {
  try {
    localStorage.setItem(prefix + k, v);
    return true;
  } catch {
    return false;
  }
}
const friday =
  read("friday") || shift(today, (5 - new Date().getDay() + 7) % 7);
save("friday", friday);
const load = (space: string): Plan =>
  JSON.parse(read(space) || "null") ?? {
    rev: 0,
    tasks: space === "demo" ? sample(friday) : [],
  };
const categories = ["Study", "Project", "Personal", "Event"];
const themes = ["Light", "Dark", "System"];
function App() {
  const [space, setSpace] = useState(read("space") || "demo"),
    demo = space === "demo";
  const [plan, setPlan] = useState(() => load(space));
  const [day, setDay] = useState(
    read(space + "Day") || (demo ? friday : today),
  );
  const [view, setView] = useState(currentView);
  const [query, setQuery] = useState("");
  function go(v: View) {
    location.hash = v.toLowerCase();
    setView(v);
    setFilter("All");
    setQuery("");
  }
  useEffect(() => {
    const route = () => setView(currentView());
    window.addEventListener("hashchange", route);
    return () => window.removeEventListener("hashchange", route);
  }, []);
  useEffect(() => {
    document.title = "Aspira · " + view;
    document.querySelector("h1")?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [view]);
  const [theme, setTheme] = useState(read("theme") || "System");
  const [modal, setModal] = useState(""),
    [edit, setEdit] = useState<Task>(),
    [error, setError] = useState("");
  const [message, setMessage] = useState(""),
    [failed, setFailed] = useState(!read("friday"));
  const [filter, setFilter] = useState("All");
  const [collapsed, setCollapsed] = useState(false);
  const tasks = [...plan.tasks].sort(
    (a, b) => a.date.localeCompare(b.date) || a.start - b.start,
  );
  const daily = tasks.filter((t) => t.date === day);
  const all = view === "Tasks" || view === "Study";
  const agenda = all || view === "Calendar" || view === "Today";
  const shown = (all ? tasks : daily)
    .filter((t) => view !== "Study" || t.kind === "Study")
    .filter(
      (t) => !all || t.title.toLowerCase().includes(query.trim().toLowerCase()),
    )
    .filter(
      (t) => !all || filter === "All" || t.done === (filter === "Completed"),
    );
  const done = daily.filter((t) => t.done).length;
  const pairs = conflicts(daily),
    [a, b] = pairs[0] || [],
    move = a && propose(tasks, a, b);
  const pending = daily
    .filter((t) => !t.done)
    .reduce((n, t) => n + t.end - t.start, 0);
  function date(d: string) {
    setDay(d);
    save(space + "Day", d);
  }
  function close() {
    setModal("");
    setError("");
  }
  function commit(next: Task[] | undefined, notice: string) {
    const stored = load(space);
    if (!failed && stored.rev !== plan.rev) {
      setPlan(stored);
      close();
      setMessage("Plan updated in another tab. Please review again.");
      return;
    }
    const updated = change(plan, plan.rev, next);
    setFailed(!save(space, JSON.stringify(updated)));
    setPlan(updated);
    close();
    setMessage(notice);
  }
  useEffect(() => {
    if (message) {
      const id = setTimeout(() => setMessage(""), 3800);
      return () => clearTimeout(id);
    }
  }, [message]);
  useEffect(() => {
    const update = () => {
      if (load(space).rev !== plan.rev && !failed) {
        setPlan(load(space));
        close();
        setMessage("Plan refreshed from another tab.");
      }
    };
    window.addEventListener("storage", update);
    return () => window.removeEventListener("storage", update);
  }, [plan, space, failed]);
  function open(t?: Task) {
    setEdit(t);
    setModal("edit");
  }
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget),
      get = (k: string) => String(fd.get(k)).trim();
    const task: Task = {
      id: edit?.id ?? crypto.randomUUID(),
      title: get("title"),
      date: get("date"),
      start: minutes(get("start")),
      end: minutes(get("end")),
      done: edit?.done ?? false,
      kind: get("kind"),
      locked: fd.has("locked"),
    };
    if (!task.title || task.start >= task.end) {
      setError("Enter a title and an end time after the start.");
      return;
    }
    if (
      edit?.locked &&
      task.locked &&
      (task.date !== edit.date ||
        task.start !== edit.start ||
        task.end !== edit.end)
    ) {
      setError("Uncheck Fixed time before moving this task.");
      return;
    }
    commit(
      [...tasks.filter((t) => t.id !== task.id), task],
      edit ? "Task updated" : "Task added",
    );
    date(task.date);
    setQuery("");
    if (!agenda || (view === "Study" && task.kind !== "Study")) go("Today");
    setFilter("All");
  }

  return (
    <div className={"app " + theme + (collapsed ? " compact" : "")}>
      <aside>
        <div className="brand">
          <svg viewBox="0 0 44 40" width="39" aria-hidden="true">
            <defs>
              <linearGradient id="f" x2=".6" y2="1">
                <stop stopColor="#ad63ff" />
                <stop offset=".72" stopColor="#6020ec" />
                <stop offset=".73" stopColor="#6abfff" />
              </linearGradient>
            </defs>
            <path
              fill="#6a24de"
              d="M2 32L16 6Q21 0 27 6L30 13L17 34Q15 37 5 36Q0 36 2 32"
            />
            <path
              fill="url(#f)"
              d="M15 8Q21 -2 28 6L43 32Q45 37 38 36H32Q29 36 27 32Z"
            />
          </svg>
          <strong>Aspira</strong>
        </div>
        <Navigation view={view} go={go} />
        <footer>
          <button
            title="Backup"
            aria-label="Backup"
            onClick={() => setModal("backup")}
          >
            <Download />
            <span>Backup</span>
          </button>
          <small>
            <HardDrive />
            {failed ? "Memory only" : "Local storage"}
          </small>
        </footer>
      </aside>
      <main>
        <header>
          <button
            className="collapse"
            aria-label="Toggle sidebar"
            onClick={() => setCollapsed(!collapsed)}
          >
            <PanelLeft />
          </button>
          <select
            aria-label="Workspace"
            value={space}
            onChange={(e) => {
              if (
                failed &&
                !confirm("Unsaved changes will be lost. Switch anyway?")
              )
                return;
              const v = e.target.value;
              save("space", v);
              setSpace(v);
              setPlan(load(v));
              setDay(read(v + "Day") || (v === "demo" ? friday : today));
              go("Today");
              setMessage("");
            }}
          >
            <option value="demo">Demo workspace</option>
            <option value="personal">My workspace</option>
          </select>
          <div className="themes">
            {[Sun, Moon, Monitor].map((Icon, i) => (
              <button
                key={i}
                title={themes[i] + " theme"}
                aria-label={themes[i] + " theme"}
                aria-pressed={theme === themes[i]}
                onClick={() => {
                  setTheme(themes[i]);
                  save("theme", themes[i]);
                }}
              >
                <Icon />
              </button>
            ))}
          </div>
          <button
            aria-label="Inbox"
            aria-current={view === "Inbox" ? "page" : undefined}
            onClick={() => go("Inbox")}
          >
            <Bell />
          </button>
          <button
            className="primary add"
            aria-label="Add task"
            onClick={() => open()}
          >
            <Plus />
            <span>Add task</span>
          </button>
        </header>
        <article>
          {failed && (
            <p role="alert">
              Storage unavailable. Export tasks before leaving.
            </p>
          )}
          <section className="hero">
            <img src={tram} alt="" />
            <div>
              <small className="eyebrow">
                {(!agenda && view !== "Assistant") || all
                  ? demo
                    ? "DEMO WORKSPACE"
                    : "MY WORKSPACE"
                  : label(day, {
                      weekday: "long",
                      month: "long",
                      day: "numeric",
                      year: "numeric",
                    })}
              </small>
              <h1 tabIndex={-1}>
                {view === "Today" && day !== today
                  ? label(day, { weekday: "long" })
                  : view}
              </h1>
              {agenda && (
                <p>
                  {all
                    ? shown.length + " matching tasks"
                    : daily.length
                      ? done +
                        " of " +
                        daily.length +
                        " completed · " +
                        Math.round((done * 100) / daily.length) +
                        "%"
                      : "Make a little time for what matters."}
                </p>
              )}
              {agenda && !all && !!daily.length && (
                <progress
                  aria-label="Daily progress"
                  max={daily.length}
                  value={done}
                />
              )}
            </div>
          </section>
          {view === "Calendar" && (
            <div className="week">
              {Array.from({ length: 7 }, (_, i) => {
                const d = shift(
                  day,
                  i - ((new Date(day + "T12:00").getDay() + 6) % 7),
                );
                return (
                  <button
                    key={d}
                    className={day === d ? "selected" : ""}
                    onClick={() => date(d)}
                  >
                    {label(d, { weekday: "short" })}
                    <b>{Number(d.slice(-2))}</b>
                    {tasks.filter((t) => t.date === d).length || "–"}
                  </button>
                );
              })}
            </div>
          )}
          <Panel
            view={view}
            go={go}
            review={() => setModal("review")}
            conflict={!!a}
            add={() => open()}
            backup={() => setModal("backup")}
          />
          {view === "Analytics" && (
            <section className="card">
              <h2>Daily progress</h2>
              <p>
                {label(day)} ·{" "}
                {daily.length
                  ? done +
                    " of " +
                    daily.length +
                    " completed (" +
                    Math.round((100 * done) / daily.length) +
                    "%)"
                  : "No tasks scheduled"}
              </p>
              <button onClick={() => go("Calendar")}>Choose day</button>
            </section>
          )}
          {agenda && (
            <div className={all ? "" : "grid"}>
              <section className="card agenda">
                <div className="row">
                  <h2>
                    <ListChecks />
                    {all ? "Task list" : "Daily agenda"}
                  </h2>
                  {all ? (
                    <select
                      aria-label="Filter"
                      value={filter}
                      onChange={(e) => setFilter(e.target.value)}
                    >
                      {["All", "Pending", "Completed"].map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  ) : (
                    <div className="dates">
                      <button
                        aria-label="Previous day"
                        onClick={() => date(shift(day, -1))}
                      >
                        <ChevronLeft />
                      </button>
                      <button
                        onClick={() => date(today)}
                        aria-label="Go to today"
                      >
                        Today
                      </button>
                      <button
                        aria-label="Next day"
                        onClick={() => date(shift(day, 1))}
                      >
                        <ChevronRight />
                      </button>
                    </div>
                  )}
                </div>
                {all && (
                  <input
                    className="search"
                    type="search"
                    aria-label="Search tasks"
                    placeholder="Search tasks"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                )}
                {shown.map((t) => (
                  <div className="item" key={t.id}>
                    <div className="time">
                      {all && <small>{t.date}</small>}
                      {time(t.start)}
                      <small>{time(t.end)}</small>
                    </div>
                    <label className="check">
                      <input
                        type="checkbox"
                        aria-label={"Complete " + t.title}
                        checked={t.done}
                        onChange={() =>
                          commit(
                            tasks.map((x) =>
                              x.id === t.id ? { ...t, done: !t.done } : x,
                            ),
                            t.done ? "Task reopened" : "Task completed",
                          )
                        }
                      />
                    </label>
                    <button
                      className={"task " + (t.done ? "done" : "")}
                      onClick={() => open(t)}
                    >
                      <strong>{t.title}</strong>
                      <small>
                        {t.kind}
                        {t.locked && <LockKeyhole />}
                      </small>
                    </button>
                    <button
                      aria-label={"Edit " + t.title}
                      onClick={() => open(t)}
                    >
                      <ChevronRight />
                    </button>
                  </div>
                ))}
                {!shown.length && (
                  <div className="empty">
                    <CalendarCheck />
                    <p>
                      {all && (query || filter !== "All")
                        ? "No matching tasks."
                        : "No tasks here yet."}
                    </p>
                    <button className="selected" onClick={() => open()}>
                      Create a task
                    </button>
                  </div>
                )}
              </section>
              {!all && (
                <div className="side">
                  {a ? (
                    <section className="card warn">
                      <h2>
                        <TriangleAlert />
                        Schedule conflict
                      </h2>
                      <p>
                        These tasks overlap on {label(day, { weekday: "long" })}
                        .
                      </p>
                      {[a, b].map((t) => (
                        <div className="slot" key={t.id}>
                          {t.kind === "Event" ? <CalendarDays /> : <BookOpen />}
                          <strong>{t.title}</strong>
                          <small>{time(t.start)}</small>
                        </div>
                      ))}
                      <button
                        className="primary wide"
                        onClick={() => setModal("review")}
                      >
                        Review conflict
                        <ArrowRight />
                      </button>
                    </section>
                  ) : (
                    <section className="card">
                      <h2>
                        <CheckCircle2 />
                        No conflicts
                      </h2>
                      <p>Your open tasks fit together.</p>
                    </section>
                  )}
                  <section className="card">
                    <h2>
                      <Clock3 />
                      Time remaining
                    </h2>
                    <h3>
                      {Math.floor(pending / 60)}h {pending % 60}m
                    </h3>
                    <small>Across {daily.length - done} unfinished tasks</small>
                  </section>
                  <button className="selected" onClick={() => go("Tasks")}>
                    View all tasks
                  </button>
                  {demo && (
                    <small>
                      Sample tasks only. Switch to My workspace for your own
                      plan.
                    </small>
                  )}
                </div>
              )}
            </div>
          )}
          <div
            className="bottom"
            hidden={!message && !plan.previous}
            role="status"
          >
            {message || " "}
            {plan.previous && (
              <button onClick={() => commit(plan.previous, "Change undone")}>
                <Undo2 />
                Undo last change
              </button>
            )}
          </div>
        </article>
      </main>
      {modal && (
        <dialog
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onCancel={close}
          aria-labelledby="title"
        >
          <div className="row">
            <h2 id="title">
              {modal === "backup"
                ? "Task backup"
                : modal === "edit"
                  ? edit
                    ? "Edit task"
                    : "Add task"
                  : modal === "delete"
                    ? "Delete task?"
                    : "Review conflict"}
            </h2>
            <button aria-label="Close" onClick={close}>
              <X />
            </button>
          </div>
          {modal === "backup" ? (
            <>
              <p>
                Save a copy of your current tasks. Keep the file private.
                Browser data can be cleared or lost when the app moves.
              </p>
              <button
                title="Download task backup"
                onClick={() => {
                  const url = URL.createObjectURL(
                    new Blob(
                      [
                        JSON.stringify(
                          { space, plan: { tasks: plan.tasks } },
                          null,
                          2,
                        ),
                      ],
                      { type: "application/json" },
                    ),
                  );
                  const el = document.createElement("a");
                  el.href = url;
                  el.download = "Aspira-" + space + ".json";
                  el.click();
                  setTimeout(() => URL.revokeObjectURL(url), 2000);
                }}
              >
                <Download />
                <span>Download JSON</span>
              </button>
              <label>
                Restore from JSON
                <input
                  type="file"
                  accept=".json"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    e.target.value = "";
                    try {
                      if (file.size > 5000000) throw Error();
                      const data = JSON.parse(await file.text());
                      const rows: Task[] = data.plan.tasks;
                      if (data.space !== space) {
                        setError(
                          "Select the matching workspace before restoring.",
                        );
                        return;
                      }
                      if (
                        !Array.isArray(rows) ||
                        new Set(rows.map((t) => t.id)).size !== rows.length ||
                        !rows.every(
                          (t) =>
                            typeof t.id === "string" &&
                            typeof t.title === "string" &&
                            t.title.trim() &&
                            t.title.length <= 100 &&
                            /^\d{4}-\d{2}-\d{2}$/.test(t.date) &&
                            shift(t.date, 0) === t.date &&
                            categories.includes(t.kind) &&
                            typeof t.locked === "boolean" &&
                            typeof t.done === "boolean" &&
                            Number.isInteger(t.start) &&
                            Number.isInteger(t.end) &&
                            t.start >= 0 &&
                            t.end < 1440 &&
                            t.start < t.end,
                        )
                      )
                        throw Error();
                      if (
                        confirm(
                          "Replace " +
                            tasks.length +
                            " tasks with " +
                            rows.length +
                            " from the backup?",
                        )
                      ) {
                        commit(rows, "Backup restored");
                        go("Tasks");
                        setFilter("All");
                      }
                    } catch {
                      setError(
                        "Invalid backup. Choose an Aspira task export under 5 MB.",
                      );
                    }
                  }}
                />
              </label>
              {error && <p role="alert">{error}</p>}
            </>
          ) : modal === "edit" ? (
            <form onSubmit={submit}>
              <label>
                Task name
                <input
                  autoFocus
                  required
                  name="title"
                  maxLength={100}
                  defaultValue={edit?.title}
                  placeholder="What do you want to do?"
                />
              </label>
              <label>
                Date
                <input
                  type="date"
                  name="date"
                  required
                  defaultValue={edit?.date ?? day}
                />
              </label>
              <div className="times">
                {["start", "end"].map((key, i) => (
                  <label key={key}>
                    {i ? "End" : "Start"}
                    <input
                      type="time"
                      required
                      name={key}
                      defaultValue={clock(
                        i ? (edit?.end ?? 600) : (edit?.start ?? 540),
                      )}
                    />
                  </label>
                ))}
              </div>
              <label>
                Category
                <select
                  name="kind"
                  defaultValue={
                    edit?.kind ?? (view === "Discover" ? "Event" : "Study")
                  }
                >
                  {categories.map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </label>
              <label className="fixed">
                <input
                  type="checkbox"
                  name="locked"
                  defaultChecked={edit?.locked ?? view === "Discover"}
                />
                Fixed time
              </label>
              {error && <p role="alert">{error}</p>}
              <div className="row">
                {edit && (
                  <button
                    type="button"
                    className="danger"
                    onClick={() => setModal("delete")}
                  >
                    <Trash2 />
                    Delete
                  </button>
                )}
                <button className="primary">
                  <Check />
                  {edit ? "Save changes" : "Create task"}
                </button>
              </div>
            </form>
          ) : modal === "delete" ? (
            <>
              <p>{edit?.title}</p>
              <div className="row">
                <button onClick={close}>Cancel</button>
                <button
                  className="danger"
                  onClick={() =>
                    commit(
                      tasks.filter((t) => t.id !== edit?.id),
                      "Task deleted",
                    )
                  }
                >
                  Confirm delete
                </button>
              </div>
            </>
          ) : (
            <>
              <p>
                Keep <b>{b.title}</b> at {time(b.start)}.
              </p>
              {move ? (
                <>
                  <p>
                    Move <b>{a.title}</b> from {time(a.start)} – {time(a.end)}{" "}
                    to
                  </p>
                  <h3>
                    {time(move.start)} – {time(move.end)}
                  </h3>
                  {b.kind === "Event" && (
                    <p>
                      Includes an hour for travel. This does not register you
                      for the event.
                    </p>
                  )}
                </>
              ) : (
                <p>
                  {a.locked
                    ? "Both times are fixed. Edit a task to unlock it."
                    : "No later slot before 10 PM. Reschedule " +
                      (a.end - a.start) +
                      " minutes manually."}
                </p>
              )}
              <div className="row">
                <button onClick={close}>Cancel</button>
                {move ? (
                  <button
                    className="primary"
                    onClick={() =>
                      commit(
                        tasks.map((t) => (t.id === a.id ? move : t)),
                        "Task moved",
                      )
                    }
                  >
                    Apply move
                  </button>
                ) : (
                  <button onClick={() => open(a)}>Edit task</button>
                )}
              </div>
            </>
          )}
        </dialog>
      )}
    </div>
  );
}
if (
  import.meta.env.PROD &&
  location.protocol === "https:" &&
  "serviceWorker" in navigator
) {
  navigator.serviceWorker.register("./sw.js").catch(() => {
    document.getElementById("offline-warning")?.removeAttribute("hidden");
  });
}
createRoot(document.getElementById("root")!).render(<App />);
