import { WeeklyReview } from "./WeeklyReview";
import { LibraryPanel } from "./LibraryPanel";
import { Sharing } from "./Sharing";
import { SyncPanel } from "./SyncPanel";
import { ReminderPanel, useReminders } from "./ReminderPanel";
import { ProfilePanel } from "./ProfilePanel";
import { personal, classesOn, duringClass, type Learner } from "./learner";
import { ModulePanel, Rewards } from "./ModulePanel";
import { enabled, initialModules } from "./modules";
import { AlertPanel } from "./AlertPanel";
import { availableAt, defaultAlerts } from "./alerts";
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
import { sample, conflicts, change, propose, type Task } from "./plan";
import { Navigation, Panel, currentView, type View } from "./navigation";
import {
  archive,
  categories,
  writePlan,
  loadPlan,
  validDay,
  Stale,
  addProfile,
} from "./storage";
import { Workspaces, download, readBackup, type Session } from "./workspaces";
import { Goals, GoalForm, Links, Capacity, Limits, Preview } from "./planning";
import {
  acyclic,
  base,
  catchUp,
  deadline,
  late,
  missed,
  ordered,
  workload,
  type Plan,
  type Goal,
  type Settings,
} from "./plan";
import { Study, SourceLink, ExportCalendar } from "./study";
import { Conversation, Memory, Inbox } from "./conversation";
import {
  defaults as assistantDefaults,
  reminderAt,
  type Preferences,
} from "./assistant";
import { Discover, EventInbox } from "./discover";
import { notices, type Listing } from "./discovery";
import tram from "./tram.png";
import "./style.css";

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) =>
  d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
function localClock() {
  const now = new Date();
  return { day: iso(now), minute: now.getHours() * 60 + now.getMinutes() };
}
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
const storedFriday = read("friday");
const friday = validDay(storedFriday)
  ? storedFriday
  : shift(today, (5 - new Date().getDay() + 7) % 7);
if (storedFriday === null) save("friday", friday);
const themes = ["Light", "Dark", "System"];
function App({ db, profile, profiles, initial, switchTo, preserve }: Session) {
  const space = profile.id,
    demo = space === "demo";
  const [plan, setPlan] = useState(initial);
  const settings = plan.settings ?? base;
  const learner = personal(settings);
  const [intro, setIntro] = useState<"home" | "guide" | "form">("home");
  const [suggestion, setSuggestion] = useState<string>();
  const [dismiss, setDismiss] = useState(false);
  const [chatVersion, setChatVersion] = useState(0);
  const [goal, setGoal] = useState<Goal>();
  const [link, setLink] = useState<string>();
  const [preview, setPreview] = useState<ReturnType<typeof catchUp>>();
  const [now, setNow] = useState(localClock);
  useEffect(() => {
    const timer = setInterval(() => setNow(localClock()), 30000);
    return () => clearInterval(timer);
  }, []);
  const preferences = settings.assistant ?? assistantDefaults;
  const currentTime = new Date(now.day + "T00:00:00");
  currentTime.setMinutes(now.minute);
  const modules = settings.modules ?? initialModules;
  const listings = modules.Discover ? (settings.listings ?? []) : [];
  const checkedAt = Date.now();
  const alerts = settings.alerts ?? defaultAlerts;
  const sessionAlerts = useReminders(
    plan.tasks.filter((t) => modules.Study || t.kind !== "Study"),
    listings,
    alerts.quiet,
    checkedAt,
  );
  const dueCount =
    notices(listings, checkedAt).filter(
      (n) =>
        !n.read &&
        n.at <= checkedAt &&
        (!n.event.deadline || checkedAt < n.event.deadline),
    ).length +
    plan.tasks.filter((t) => {
      const at = reminderAt(t);
      return at && at <= currentTime;
    }).length;
  const storedDay = read(space + "Day");
  const [day, setDay] = useState(
    validDay(storedDay) ? storedDay : demo ? friday : today,
  );
  const [routeView, setView] = useState(currentView);
  const view = enabled(modules, routeView) ? routeView : "Modules";
  const [query, setQuery] = useState("");
  function go(v: View) {
    setIntro("home");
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
    document.title =
      "Aspira · " + (routeView === view ? view : "Disabled · " + routeView);
    document.querySelector("h1")?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [view, routeView]);
  const [theme, setTheme] = useState(read("theme") || "System");
  const [modal, setModal] = useState(""),
    [edit, setEdit] = useState<Task>(),
    [error, setError] = useState("");
  const [message, setMessage] = useState(""),
    [saving, setSaving] = useState(false);
  const pendingWrite = React.useRef(false);
  const channel = React.useRef<BroadcastChannel | null>(null);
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
    move = a && propose(tasks, a, b, settings);
  const pending = daily
    .filter((t) => !t.done)
    .reduce((n, t) => n + t.end - t.start, 0);
  function date(d: string) {
    setDay(d);
    save(space + "Day", d);
  }
  function close() {
    document.querySelector<HTMLDialogElement>("dialog[open]")?.close();
    setModal("");
    setError("");
  }
  async function commit(
    next: Task[] | undefined,
    notice: string,
    nextSettings: Settings = settings,
    restored?: Plan,
    preferenceOnly:
      | false
      | "assistant"
      | "listings"
      | "alerts"
      | "modules"
      | "learner" = false,
  ) {
    if (pendingWrite.current) return false;
    pendingWrite.current = true;
    setSaving(true);
    try {
      const updated: Plan = preferenceOnly
        ? {
            ...plan,
            rev: plan.rev + 1,
            settings: nextSettings,
            previousSettings: plan.previous
              ? {
                  ...(plan.previousSettings ?? base),
                  [preferenceOnly]: nextSettings[preferenceOnly],
                }
              : undefined,
          }
        : change(plan, plan.rev, next, nextSettings);
      if (
        restored?.previous &&
        plan.rev === 0 &&
        !plan.tasks.length &&
        !plan.previous
      ) {
        updated.previous = restored.previous;
        updated.previousSettings = restored.previousSettings ?? base;
      }
      await writePlan(db, space, plan, updated);
      if (restored) setChatVersion((v) => v + 1);
      setPlan(updated);
      close();
      setMessage(notice);
      channel.current?.postMessage(space);
      return true;
    } catch (e) {
      if (e instanceof Stale) {
        const latest = await loadPlan(db, space).catch(() => null);
        if (latest?.plan) {
          setPlan(latest.plan);
          close();
          setMessage("Plan changed in another tab. Review it before retrying.");
          return false;
        }
      }
      setError(
        "Could not save. Your previous plan is unchanged. Check browser storage and retry.",
      );
      return false;
    } finally {
      pendingWrite.current = false;
      setSaving(false);
    }
  }
  useEffect(() => {
    if (message) {
      const id = setTimeout(() => setMessage(""), 3800);
      return () => clearTimeout(id);
    }
  }, [message]);
  useEffect(() => {
    if (!("BroadcastChannel" in window)) return;
    const bus = new BroadcastChannel("aspira-plans");
    channel.current = bus;
    bus.onmessage = async (e) => {
      if (e.data !== space || pendingWrite.current || modal) return;
      const current = await loadPlan(db, space).catch(() => null);
      if (current?.plan) {
        const latest = current.plan;
        setPlan((old) => (old.rev < latest.rev ? latest : old));
      }
    };
    return () => {
      channel.current = null;
      bus.close();
    };
  }, [db, space, modal]);
  async function savePreferences(value: Preferences) {
    const assistant =
      JSON.stringify(value) === JSON.stringify(assistantDefaults)
        ? undefined
        : value;
    const success = await commit(
      plan.tasks,
      "Preferences saved",
      { ...settings, assistant },
      undefined,
      "assistant",
    );
    if (success && view === "Memory") setChatVersion((v) => v + 1);
    return success;
  }
  function saveListings(next: Listing[], notice: string) {
    return commit(
      plan.tasks,
      notice,
      { ...settings, listings: next },
      undefined,
      "listings",
    );
  }
  async function saveLearner(value?: Learner) {
    return commit(
      plan.tasks,
      value ? "Profile saved" : "Profile deleted",
      { ...settings, learner: value },
      undefined,
      "learner",
    );
  }
  function editGoal(g?: Goal) {
    setSuggestion(undefined);
    setGoal(g);
    setModal("goal");
  }
  function saveGoal(g: Goal) {
    if (
      !g.title ||
      new Set(g.milestones).size !== g.milestones.length ||
      g.milestones.some((m) => m.length > 100)
    ) {
      setError("Enter a goal and unique milestones of up to 100 characters.");
      return;
    }
    const linked = tasks.filter((t) => t.goal === g.id);
    if (
      linked.some((t) => t.milestone && !g.milestones.includes(t.milestone))
    ) {
      setError(
        "Reassign linked tasks before removing or renaming their milestone.",
      );
      return;
    }
    if (g.due && linked.some((t) => !t.done && t.date > g.due!)) {
      setError("Some linked tasks are scheduled after this target date.");
      return;
    }
    const goals = goal
      ? settings.goals.map((x) => (x.id === g.id ? g : x))
      : [...settings.goals, g];
    commit(tasks, "Goal saved", { ...settings, goals });
  }
  function removeGoal() {
    if (
      !goal ||
      !confirm(
        "Delete this goal and unlink its tasks? All scheduled tasks will stay.",
      )
    )
      return;
    commit(
      tasks.map((t) =>
        t.goal === goal.id
          ? { ...t, goal: undefined, milestone: undefined }
          : t,
      ),
      "Goal removed",
      { ...settings, goals: settings.goals.filter((g) => g.id !== goal.id) },
    );
  }
  function toggle(t: Task) {
    if (!t.done && t.after && !tasks.find((x) => x.id === t.after)?.done) {
      setError("Complete the prerequisite first.");
      return;
    }
    if (t.done && tasks.some((x) => x.after === t.id && x.done)) {
      setError("Reopen dependent tasks first.");
      return;
    }
    commit(
      tasks.map((x) => (x.id === t.id ? { ...t, done: !t.done } : x)),
      t.done ? "Task reopened" : "Task completed",
    );
  }
  function open(t?: Task, goalId?: string) {
    setError("");
    setLink(goalId);
    setEdit(t);
    setModal("edit");
  }
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget),
      get = (k: string) => String(fd.get(k) ?? "").trim();
    const task: Task = {
      source: edit?.source,
      remind: get("remind") ? Number(get("remind")) : undefined,
      id: edit?.id ?? crypto.randomUUID(),
      title: get("title"),
      date: get("date"),
      start: minutes(get("start")),
      end: minutes(get("end")),
      done: edit?.done ?? false,
      kind: get("kind"),
      locked: fd.has("locked"),
      goal: get("goal") || undefined,
      milestone: get("milestone") || undefined,
      due: get("due") || undefined,
      after: get("after") || undefined,
    };
    if (!task.title || task.start >= task.end) {
      setError("Enter a title and an end time after the start.");
      return;
    }
    const others = tasks.filter((t) => t.id !== task.id);
    if (!acyclic([...others, task])) {
      setError("Choose a prerequisite that does not create a cycle.");
      return;
    }
    if (
      !ordered(task, others) ||
      (task.done &&
        task.after &&
        !others.find((t) => t.id === task.after)?.done)
    ) {
      setError(
        "Schedule prerequisites first and finish them before completing dependent tasks.",
      );
      return;
    }
    if (late(task, settings)) {
      setError("Schedule this task on or before its deadline and goal target.");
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
    if (
      !(await commit(
        [...tasks.filter((t) => t.id !== task.id), task],
        edit ? "Task updated" : "Task added",
      ))
    )
      return;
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
        <Navigation modules={modules} view={view} go={go} />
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
            {saving ? "Saving…" : "IndexedDB"}
          </small>
        </footer>
      </aside>
      <main>
        <header>
          <button
            className="collapse"
            aria-label="Toggle sidebar"
            aria-expanded={!collapsed}
            onClick={() => setCollapsed(!collapsed)}
          >
            <PanelLeft />
          </button>
          <select
            aria-label="Workspace"
            value={space}
            disabled={saving}
            onChange={(e) => switchTo(e.target.value)}
          >
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
            <option value="new">+ New workspace</option>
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
            {dueCount > 0 &&
              availableAt(alerts.quiet, checkedAt) === checkedAt && (
                <span className="due-count" role="status">
                  {dueCount}
                </span>
              )}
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
          {!modal && error && <p role="alert">{error}</p>}
          <section className="hero">
            <img src={tram} alt="" decoding="async" />
            <div>
              <small className="eyebrow">
                {(!agenda && view !== "Assistant") || all
                  ? demo
                    ? "DEMO WORKSPACE"
                    : profile.name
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

          {view === "Today" && !settings.learner && !dismiss && (
            <section className="card setup-banner">
              <div>
                <strong>
                  {demo
                    ? "Ready to plan your own week?"
                    : "Plan around your week"}
                </strong>
                <small>
                  {demo
                    ? "Explore the demo or switch to My workspace for personal setup."
                    : "Tell Aspira about your goals, college hours and event preferences. Optional and saved locally."}
                </small>
              </div>
              <div className="event-actions">
                {demo ? (
                  <button
                    className="selected"
                    disabled={saving}
                    onClick={() => switchTo("personal")}
                  >
                    Open My workspace
                  </button>
                ) : (
                  <>
                    <button
                      className="primary"
                      onClick={() => {
                        go("Profile");
                        setIntro("guide");
                      }}
                    >
                      Guided setup
                    </button>
                    <button
                      className="selected"
                      onClick={() => {
                        go("Profile");
                        setIntro("form");
                      }}
                    >
                      Use a form
                    </button>
                  </>
                )}
                <button onClick={() => setDismiss(true)}>Skip for now</button>
              </div>
            </section>
          )}
          {view === "Today" && settings.learner && (
            <section className="card setup-banner">
              <div>
                <strong>
                  {learner
                    ? learner.name
                      ? "Hello, " + learner.name
                      : "Your focus"
                    : "Profile paused"}
                </strong>
                <small>
                  {learner?.priority ||
                    learner?.ambition ||
                    learner?.wishes ||
                    "Manage your profile in this workspace."}
                </small>
              </div>
              <button className="selected" onClick={() => go("Profile")}>
                View profile
              </button>
            </section>
          )}
          {view === "Profile" && (
            <ProfilePanel
              value={settings.learner}
              space={space}
              save={saveLearner}
              saving={saving}
              modules={modules}
              revision={plan.rev}
              go={go}
              initialMode={intro}
              goal={(title) => {
                editGoal();
                setSuggestion(title);
              }}
              backup={() => setModal("backup")}
            />
          )}
          {view === "Memory" && (
            <section className="card setup-banner">
              <span>
                Personal goals and college hours have separate controls.
              </span>
              <button className="selected" onClick={() => go("Profile")}>
                Manage profile
              </button>
            </section>
          )}
          {agenda && !all && classesOn(settings, day).length > 0 && (
            <section className="card setup-banner">
              <div>
                <strong>
                  College ·{" "}
                  {classesOn(settings, day)
                    .map((b) => clock(b.start) + "–" + clock(b.end))
                    .join(", ")}
                </strong>
                <small>
                  Reserved in suggestions ·{" "}
                  {
                    daily.filter((t) => !t.done && duringClass(settings, t))
                      .length
                  }{" "}
                  overlapping tasks
                </small>
              </div>
              <button onClick={() => go("Profile")}>Review timetable</button>
            </section>
          )}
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
          <div hidden={view !== "Study"}>
            {modules.Study && (
              <Study
                plan={plan}
                clock={localClock}
                commit={commit}
                saving={saving}
                show={(d) => {
                  date(d);
                  go("Calendar");
                }}
              />
            )}
          </div>
          {view === "Calendar" && (
            <ExportCalendar day={day} tasks={tasks} space={space} />
          )}
          {view === "Goals" && (
            <Goals
              goals={settings.goals}
              tasks={tasks}
              edit={editGoal}
              add={(g) => open(undefined, g.id)}
              open={open}
            />
          )}
          {view === "Calendar" && (
            <Capacity
              s={settings}
              tasks={tasks}
              day={day}
              date={date}
              edit={() => setModal("capacity")}
              count={tasks.filter((t) => missed(t, now)).length}
              review={() => {
                setPreview(catchUp(plan, day, localClock()));
                setModal("missed");
              }}
            />
          )}
          <div hidden={view !== "Assistant"}>
            {modules.Assistant && (modules.Study || modules.Discover) ? (
              <Conversation
                visible={view === "Assistant"}
                key={chatVersion + JSON.stringify(modules)}
                day={day}
                plan={plan}
                clock={localClock}
                go={go}
                saving={saving}
                save={savePreferences}
                commit={commit}
                review={() => setModal("review")}
                conflict={!!a}
              />
            ) : (
              <p>
                Enable Study or Discover in More → Modules to use the assistant.
              </p>
            )}
          </div>
          {view === "Memory" && (
            <Memory
              key={plan.rev}
              space={space}
              saved={preferences}
              save={savePreferences}
              saving={saving}
            />
          )}
          {view === "Inbox" && (
            <>
              <ReminderPanel
                session={sessionAlerts}
                quiet={alerts.quiet}
                discover={modules.Discover}
              />
              <AlertPanel
                alerts={alerts}
                now={checkedAt}
                clock={Date.now}
                saving={saving}
                save={(next) =>
                  commit(
                    plan.tasks,
                    "Alert settings saved",
                    { ...settings, alerts: next },
                    undefined,
                    "alerts",
                  )
                }
                count={dueCount}
                rows={listings}
                space={space}
              />
              <Inbox
                tasks={tasks}
                open={open}
                now={currentTime}
                study={modules.Study}
              />
            </>
          )}
          {view === "Discover" && (
            <Discover
              key={JSON.stringify([
                learner?.city,
                learner?.budget,
                learner?.paused,
              ])}
              plan={plan}
              now={checkedAt}
              clock={Date.now}
              save={saveListings}
              saving={saving}
              add={() => open()}
              schedule={async (task) => {
                if (await commit([...plan.tasks, task], "Fixed event added")) {
                  date(task.date);
                  go("Calendar");
                }
              }}
            />
          )}
          {view === "Inbox" && (
            <EventInbox
              rows={listings}
              now={checkedAt}
              save={saveListings}
              saving={saving}
            />
          )}
          {view === "Modules" && (
            <>
              {routeView !== "Modules" && (
                <p role="status">
                  {routeView} is off. Enable it here to reopen it.
                </p>
              )}
              <ModulePanel
                key={plan.rev}
                modules={modules}
                tasks={tasks}
                saving={saving}
                toggle={(next) =>
                  commit(
                    plan.tasks,
                    "Modules updated",
                    { ...settings, modules: next },
                    undefined,
                    "modules",
                  )
                }
                apply={(items) =>
                  commit(
                    [...plan.tasks, ...items],
                    "Imported " + items.length + " tasks",
                  )
                }
              />
            </>
          )}
          {view === "Rewards" && <Rewards tasks={tasks} today={now.day} />}
          {view === "Sharing" && (
            <Sharing
              key={profile.id}
              tasks={tasks}
              demo={profile.id === "demo"}
            />
          )}
          {view === "Library" && (
            <LibraryPanel
              key={space}
              tasks={tasks}
              notes={settings.notes ?? []}
              saving={saving}
              save={(notes, notice) =>
                commit([...plan.tasks], notice, { ...settings, notes })
              }
            />
          )}
          <SyncPanel
            visible={view === "Sync"}
            profile={profile}
            plan={plan}
            saving={saving}
            preserve={preserve}
            apply={(p) => commit(p.tasks, "Cloud copy applied", p.settings, p)}
            backup={() => setModal("backup")}
            open={() => go("Sync")}
          />
          <Panel
            modules={modules}
            view={view}
            go={go}
            backup={() => setModal("backup")}
          />
          <WeeklyReview
            key={"weekly-" + space}
            visible={view === "Analytics"}
            tasks={tasks}
            day={day}
            today={now.day}
            choose={date}
            calendar={() => go("Calendar")}
            saving={saving}
            notes={settings.notes ?? []}
            save={(note) =>
              commit([...plan.tasks], "Review saved in Library", {
                ...settings,
                notes: [note, ...(settings.notes ?? [])],
              })
            }
          />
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
                        onChange={() => toggle(t)}
                      />
                    </label>
                    <button
                      className={"task " + (t.done ? "done" : "")}
                      onClick={() => open(t)}
                    >
                      <strong>{t.title}</strong>
                      <small>
                        {t.kind}
                        {t.remind !== undefined &&
                          " · Reminder " + t.remind + " min before"}
                        {t.source && " · PDF p. " + t.source.page}
                        {t.goal &&
                          " · " +
                            settings.goals.find((g) => g.id === t.goal)?.title}
                        {t.milestone && " / " + t.milestone}
                        {deadline(t, settings) &&
                          " · Due " + deadline(t, settings)}
                        {t.after &&
                          " · After " +
                            tasks.find((x) => x.id === t.after)?.title}
                        {missed(t, now) && " · Missed"}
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
            if (el && !el.open) {
              el.showModal();
              el.querySelector<HTMLInputElement>("input[name=title]")?.focus();
            }
          }}
          onCancel={(e) => (saving ? e.preventDefault() : close())}
          aria-labelledby="title"
        >
          <div className="row">
            <h2 id="title">
              {modal === "goal"
                ? goal
                  ? "Edit goal"
                  : "New goal"
                : modal === "capacity"
                  ? "Daily capacity"
                  : modal === "missed"
                    ? "Review missed tasks"
                    : modal === "backup"
                      ? "Task backup"
                      : modal === "edit"
                        ? edit
                          ? "Edit task"
                          : "Add task"
                        : modal === "delete"
                          ? "Delete task?"
                          : "Review conflict"}
            </h2>
            <button disabled={saving} aria-label="Close" onClick={close}>
              <X />
            </button>
          </div>
          {modal === "goal" ? (
            <GoalForm
              suggestion={suggestion}
              goal={goal}
              save={saveGoal}
              remove={removeGoal}
            />
          ) : modal === "capacity" ? (
            <Limits
              s={settings}
              save={(s) => {
                if (s.start >= s.end) {
                  setError("Latest end must be after earliest start.");
                  return;
                }
                commit(tasks, "Capacity saved", s);
              }}
            />
          ) : modal === "missed" && preview ? (
            <Preview
              preview={preview}
              cancel={close}
              apply={async () => {
                const fresh = catchUp(plan, preview.day, localClock());
                if (
                  fresh.rev !== preview.rev ||
                  JSON.stringify(fresh.moves) !== JSON.stringify(preview.moves)
                ) {
                  setPreview(fresh);
                  setError("The schedule changed. Review the updated times.");
                  return;
                }
                if (await commit(fresh.tasks, "Missed tasks rescheduled"))
                  date(preview.day);
              }}
            />
          ) : modal === "backup" ? (
            <>
              <p>
                <strong>{profile.name}</strong> · {tasks.length} tasks ·{" "}
                {settings.goals.length} goals · {settings.notes?.length ?? 0}{" "}
                library entries
              </p>
              <p>
                Stored locally unless you use Sync. Clearing site data can erase
                local workspaces. JSON includes notes, templates, profiles,
                class times, event listings, organizer links, module settings,
                preferences, reminders, undo history and any PDF names,
                fingerprints and page references. Original PDFs stay separate.
                Keep it private.
              </p>
              <button
                className="primary"
                onClick={() => download(space, archive(profile, plan))}
              >
                <Download />
                Download JSON
              </button>
              <label>
                Restore from JSON
                <input
                  type="file"
                  accept=".json"
                  disabled={saving}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    setSaving(true);
                    setError("");
                    try {
                      const backup = await readBackup(file);
                      if (backup.profile.id !== space) {
                        if (
                          !profiles.some((p) => p.id === backup.profile.id) &&
                          backup.profile.id.startsWith("profile-")
                        ) {
                          if (
                            confirm(
                              "Create a separate workspace named " +
                                backup.profile.name +
                                " with " +
                                backup.plan.tasks.length +
                                " tasks?",
                            )
                          ) {
                            await addProfile(db, backup.profile, backup.plan);
                            save("v3.selected", backup.profile.id);
                            location.reload();
                          }
                          return;
                        }
                        setError(
                          "Select the matching workspace before restoring.",
                        );
                        return;
                      }
                      if (
                        confirm(
                          "Replace " +
                            tasks.length +
                            " tasks in " +
                            profile.name +
                            " with " +
                            backup.plan.tasks.length +
                            " tasks and " +
                            (backup.plan.settings?.goals.length ?? 0) +
                            " goals and " +
                            (backup.plan.settings?.notes?.length ?? 0) +
                            " library entries? This also replaces the profile, event listings, capacity, modules, alerts and assistant preferences.",
                        )
                      ) {
                        if (
                          await commit(
                            backup.plan.tasks,
                            "Backup restored",
                            backup.plan.settings ?? base,
                            backup.plan,
                          )
                        )
                          go("Tasks");
                      }
                    } catch {
                      setError(
                        "Restore failed. Check the backup format, size (50 MB maximum) and available storage.",
                      );
                    } finally {
                      setSaving(false);
                    }
                  }}
                />
              </label>
              <button
                className="danger"
                disabled={saving || !tasks.length}
                onClick={async () => {
                  if (
                    confirm(
                      "Clear all " +
                        tasks.length +
                        " tasks in " +
                        profile.name +
                        "? Download a backup first. Undo is available until the next edit.",
                    )
                  )
                    await commit([], "Tasks cleared");
                }}
              >
                Clear tasks
              </button>
            </>
          ) : modal === "edit" ? (
            <form onSubmit={submit}>
              <label>
                Task name
                <input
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
              <label>
                Inbox reminder (minutes before)
                <input
                  type="number"
                  name="remind"
                  min="0"
                  max="1440"
                  placeholder="Off"
                  defaultValue={edit?.remind}
                />
              </label>
              {modules.Study && edit?.source && (
                <SourceLink source={edit.source} />
              )}
              <Links
                settings={settings}
                tasks={tasks}
                task={edit}
                initial={link}
              />
              <label className="fixed">
                <input
                  type="checkbox"
                  name="locked"
                  defaultChecked={edit?.locked ?? view === "Discover"}
                />
                Fixed time
              </label>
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
              {tasks.some((t) => t.after === edit?.id) && (
                <p>
                  Deleting this task will remove it as a prerequisite from
                  dependent tasks.
                </p>
              )}
              <div className="row">
                <button onClick={close}>Cancel</button>
                <button
                  className="danger"
                  onClick={() =>
                    commit(
                      tasks
                        .filter((t) => t.id !== edit?.id)
                        .map((t) =>
                          t.after === edit?.id ? { ...t, after: undefined } : t,
                        ),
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
                    : workload(tasks, a.date) > settings.limit
                      ? "Over daily capacity by " +
                        (workload(tasks, a.date) - settings.limit) +
                        " min. Choose another day or adjust capacity in Calendar."
                      : "No later slot fits your schedule and limits. Reschedule " +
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
          {error && <p role="alert">{error}</p>}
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
createRoot(document.getElementById("root")!).render(
  <Workspaces
    demo={sample(friday)}
    selected={read("v3.selected") ?? read("space") ?? "demo"}
  >
    {(session) => <App {...session} />}
  </Workspaces>,
);
