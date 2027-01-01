import { About } from "./About";
import { StorageReview } from "./StorageReview";
import { enabled, type Modules } from "./modules";
import {
  Cloud,
  Share2,
  UserRound,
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
  Sync: Cloud,
  Sharing: Share2,
  Profile: UserRound,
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
  "Profile",
  "Memory",
  "Sync",
  "Sharing",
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

type Props = { modules: Modules; view: View; go: (v: View) => void };
export function Navigation({ modules, view, go }: Props) {
  return (
    <nav aria-label="Main">
      {primary
        .filter((v) => enabled(modules, v))
        .map((v) => {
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
  Library:
    "Notes, files and PDF search are planned. For now, search your task titles.",
  Automations:
    "No background jobs are running. Schedule changes require your review.",
};
export function Panel({
  modules,
  view,
  go,
  backup,
}: Props & {
  backup: () => void;
}) {
  if (view === "More")
    return (
      <section className="tools" aria-label="Planner tools">
        {[...desktop, ...secondary]
          .filter((v) => enabled(modules, v))
          .map((v) => {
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
  if (view === "Settings")
    return (
      <>
        <section className="card">
          <h2>Appearance and data</h2>
          <p>
            Choose light, dark or system in the top bar. Tasks are local unless
            you enable Sync. Clearing site data can erase them.
          </p>
          <button onClick={() => go("Sync")}>Cloud sync</button>
          <button onClick={() => go("Profile")}>Personal profile</button>
          <button onClick={() => go("Memory")}>Assistant preferences</button>
          <button className="primary" onClick={backup}>
            Manage backup
          </button>
        </section>
        <StorageReview backup={backup} />
        <About />
      </>
    );
  if (!(view in upcoming)) return null;
  return (
    <section className="card">
      <h2>{view === "Inbox" ? "All quiet" : "Planned feature"}</h2>
      <p>{upcoming[view as keyof typeof upcoming]}</p>
      <button onClick={() => go(view === "Library" ? "Tasks" : "Today")}>
        {view === "Library" ? "View tasks" : "View agenda"}
      </button>
    </section>
  );
}
