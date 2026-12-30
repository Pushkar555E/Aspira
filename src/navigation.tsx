import {
  House,
  Bot,
  CalendarDays,
  BookOpen,
  Target,
  Compass,
  Library,
  Ellipsis,
  ListChecks,
  Gift,
  ChartColumn,
  Blocks,
  Workflow,
  Brain,
  Settings,
  Bell,
} from "lucide-react";

const icons = {
  Today: House,
  Assistant: Bot,
  Calendar: CalendarDays,
  Study: BookOpen,
  Goals: Target,
  Discover: Compass,
  Library,
  More: Ellipsis,
  Tasks: ListChecks,
  Rewards: Gift,
  Analytics: ChartColumn,
  Modules: Blocks,
  Automations: Workflow,
  Memory: Brain,
  Settings,
  Inbox: Bell,
};
export type View = keyof typeof icons;
const primary: View[] = [
  "Today",
  "Assistant",
  "Calendar",
  "Study",
  "Goals",
  "Discover",
  "Library",
  "More",
];
const secondary: View[] = [
  "Tasks",
  "Rewards",
  "Analytics",
  "Modules",
  "Automations",
  "Memory",
  "Settings",
];
const desktop: View[] = ["Calendar", "Goals", "Library"];
export function currentView(): View {
  const key = location.hash.slice(1);
  return (
    (Object.keys(icons) as View[]).find((v) => v.toLowerCase() === key) ??
    "Today"
  );
}

type Props = { view: View; go: (v: View) => void };
export function Navigation({ view, go }: Props) {
  return (
    <nav aria-label="Main">
      {primary.map((v) => {
        const Icon = icons[v];
        return (
          <button
            key={v}
            title={v}
            aria-label={v}
            aria-current={view === v ? "page" : undefined}
            className={desktop.includes(v) ? "desktop" : ""}
            onClick={() => go(v)}
          >
            <Icon aria-hidden />
            <span>{v}</span>
          </button>
        );
      })}
    </nav>
  );
}

const upcoming = {
  Goals:
    "Milestones and linked tasks are planned. You can already schedule individual tasks.",
  Discover:
    "Event monitoring is off. Add an event manually and choose Fixed time to protect its slot.",
  Library:
    "Notes, files and PDF search are planned. For now, search your task titles.",
  Rewards:
    "Offer tracking is planned. No rewards or merchandise are guaranteed.",
  Modules:
    "Module preferences are planned. Explore the available tools in More.",
  Automations:
    "No background jobs are running. Schedule changes require your review.",
  Memory:
    "Assistant memory is unavailable. No preferences are inferred from your tasks.",
  Inbox: "No notifications. Background alerts are unavailable in this version.",
};
export function Panel({
  view,
  go,
  review,
  add,
  backup,
  conflict,
}: Props & {
  review: () => void;
  add: () => void;
  backup: () => void;
  conflict: boolean;
}) {
  if (view === "More")
    return (
      <section className="tools" aria-label="Planner tools">
        {[...desktop, ...secondary].map((v) => {
          const Icon = icons[v];
          return (
            <button
              key={v}
              className={"card " + (desktop.includes(v) ? "phone" : "")}
              onClick={() => go(v)}
            >
              <Icon />
              {v}
            </button>
          );
        })}
        <button className="card phone" onClick={backup}>
          Backup
        </button>
      </section>
    );
  if (view === "Assistant")
    return (
      <section className="card">
        <h2>On-device planner</h2>
        <p>
          Rules only · No AI chat.{" "}
          {conflict
            ? "Two tasks overlap on the selected day."
            : "No open tasks overlap on the selected day."}
        </p>
        {conflict && (
          <button className="primary" onClick={review}>
            Review conflict
          </button>
        )}
        <button onClick={() => go("Calendar")}>View calendar</button>
        <button onClick={() => go("Tasks")}>Find a task</button>
      </section>
    );
  if (view === "Settings")
    return (
      <section className="card">
        <h2>Appearance and data</h2>
        <p>
          Choose light, dark or system in the top bar. Tasks stay in this
          browser profile. Clearing site data can erase them.
        </p>
        <button className="primary" onClick={backup}>
          Manage backup
        </button>
      </section>
    );
  if (!(view in upcoming)) return null;
  return (
    <section className="card">
      <h2>{view === "Inbox" ? "All quiet" : "Planned feature"}</h2>
      <p>{upcoming[view as keyof typeof upcoming]}</p>
      {view === "Discover" ? (
        <button onClick={add}>Add an event</button>
      ) : (
        <button
          onClick={() =>
            go(view === "Library" || view === "Goals" ? "Tasks" : "Today")
          }
        >
          {view === "Library" || view === "Goals"
            ? "View tasks"
            : "View agenda"}
        </button>
      )}
    </section>
  );
}
