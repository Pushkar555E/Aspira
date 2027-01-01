import { streaks } from "./progress";
import { useRef, useState, useEffect } from "react";
import { Blocks, FileInput, Gift } from "lucide-react";
import { moduleNames, type Modules } from "./modules";
import {
  formats,
  parseText,
  preview,
  type Format,
  type Preview,
} from "./imports";
import { workbook } from "./sheet";
import { calendar } from "./calendar";
import { formatMinute } from "./semester";
import type { Task } from "./plan";
const descriptions = {
  Study: "Semester planning and PDF review",
  Discover: "Event tracking, opening notices and watches",
  Assistant: "On-device commands and previews",
  Rewards: "Streaks, badges and completion milestones",
};
const label = (t: Task) =>
  t.date +
  " · " +
  formatMinute(t.start) +
  "–" +
  formatMinute(t.end) +
  " · " +
  t.title;
type Props = {
  modules: Modules;
  tasks: Task[];
  saving: boolean;
  toggle: (m: Modules) => Promise<boolean>;
  apply: (tasks: Task[]) => Promise<boolean>;
};
export function ModulePanel({ modules, tasks, saving, toggle, apply }: Props) {
  const [read, setRead] = useState<Format>(),
    [write, setWrite] = useState(false),
    [share, setShare] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState("");
  function exportSelected() {
    if (!share || !selected.length) return;
    try {
      const list = tasks
        .filter((t) => selected.includes(t.id))
        .map((t) => ({ ...t, id: crypto.randomUUID() }));
      const link = document.createElement("a");
      link.href = URL.createObjectURL(
        new Blob([calendar(list, "selected", new Date())], {
          type: "text/calendar",
        }),
      );
      link.download = "Aspira-selected.ics";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 2000);
      setShare(false);
      setSelected([]);
    } catch {
      setError("Check local times and try again.");
    }
  }
  return (
    <div className="module-panel">
      <section className="card memory">
        <h2>
          <Blocks />
          Workspace modules
        </h2>
        <p>
          Turn off a tool to hide it and stop its activity. Saved tasks, watches
          and history stay in this workspace. Unsaved drafts and chat may close.
        </p>
        {moduleNames.map((k) => (
          <label className="module-switch" key={k}>
            <input
              type="checkbox"
              aria-label={"Enable " + k}
              checked={modules[k]}
              disabled={saving}
              onChange={() => toggle({ ...modules, [k]: !modules[k] })}
            />
            <span>
              <strong>{k}</strong>
              <small>{descriptions[k]}</small>
            </span>
          </label>
        ))}
      </section>
      <section className="card memory">
        <h2>
          <FileInput />
          File permissions
        </h2>
        <p>
          Local files only. Access expires when you leave Modules or the
          workspace changes. Revoking access leaves saved tasks and previous
          downloads intact.
        </p>
        <label>
          Read one file type
          <select
            value={read ?? ""}
            onChange={(e) => {
              setRead((e.target.value as Format) || undefined);
              setWrite(false);
            }}
          >
            <option value="">No file access</option>
            {formats.map((f) => (
              <option key={f} value={f}>
                {f.toUpperCase()}
              </option>
            ))}
          </select>
        </label>
        {read && (
          <>
            <button
              onClick={() => {
                setRead(undefined);
                setWrite(false);
              }}
            >
              Revoke import
            </button>
            <Importer
              key={read}
              format={read}
              tasks={tasks}
              saving={saving}
              write={write}
              setWrite={setWrite}
              apply={apply}
            />
          </>
        )}
        <hr />
        <label className="fixed">
          <input
            type="checkbox"
            checked={share}
            onChange={(e) => {
              setShare(e.target.checked);
              setSelected([]);
              setError("");
            }}
          />
          Allow selected calendar export
        </label>
        {share && (
          <>
            <p>
              Only checked titles and times go to a local ICS download with new
              IDs. Anyone with the file can read it.
            </p>
            <div className="file-rows">
              {tasks.map((t) => (
                <label key={t.id}>
                  <input
                    type="checkbox"
                    checked={selected.includes(t.id)}
                    onChange={(e) =>
                      setSelected(
                        e.target.checked
                          ? [...selected, t.id]
                          : selected.filter((id) => id !== t.id),
                      )
                    }
                  />
                  {label(t)}
                </label>
              ))}
            </div>
            <button disabled={!selected.length} onClick={exportSelected}>
              Download selected ({selected.length})
            </button>
            {error && <p role="alert">{error}</p>}
          </>
        )}
        <p>
          These permissions apply to this panel. Backup and Calendar remain
          separate manual downloads. Cloud accounts, sync and connected services
          are off.
        </p>
      </section>
    </div>
  );
}
function Importer({
  format,
  tasks,
  write,
  setWrite,
  apply,
  saving,
}: Pick<Props, "tasks" | "apply" | "saving"> & {
  format: Format;
  write: boolean;
  setWrite: (v: boolean) => void;
}) {
  const [data, setData] = useState<Preview>(),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [checked, setChecked] = useState<string[]>([]);
  const turn = useRef(0);
  useEffect(
    () => () => {
      turn.current++;
    },
    [],
  );
  function cancel() {
    turn.current++;
    setData(undefined);
    setChecked([]);
    setWrite(false);
    setError("");
    setBusy(false);
  }
  async function load(file: File) {
    cancel();
    const id = turn.current;
    setBusy(true);
    try {
      if (
        !file.name.toLowerCase().endsWith("." + format) ||
        file.size > 1048576
      )
        throw Error("Choose a matching file up to 1 MiB.");
      const parsed =
        format === "xlsx"
          ? await workbook(file)
          : parseText(format, await file.text());
      const result = await preview(parsed, tasks, () => id === turn.current);
      if (id !== turn.current) return;
      setData(result);
      setChecked(result.items.filter((i) => !i.overlap).map((i) => i.task.id));
    } catch (e) {
      if (id === turn.current)
        setError(e instanceof Error ? e.message : "Could not read file.");
    } finally {
      if (id === turn.current) setBusy(false);
    }
  }
  const chosen =
    data?.items.filter((i) => checked.includes(i.task.id)).map((i) => i.task) ??
    [];
  return (
    <div>
      <p>
        {format === "ics"
          ? "Single same-day events in UTC or device time. No recurrence, named zones or all-day events."
          : format === "md" || format === "json"
            ? "Use checklist lines like - [ ] 2027-04-12 09:00-10:00 Reading" +
              (format === "json"
                ? " in plain messages[].text. Other chat content is skipped."
                : ".")
            : "Headers: title, date, start, end, kind (optional). Use text cells, YYYY-MM-DD and HH:MM."}
      </p>
      <label>
        Choose {format.toUpperCase()} file
        <input
          type="file"
          accept={"." + format}
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) load(f);
          }}
        />
      </label>
      {busy && <p role="status">Reading locally…</p>}
      {error && <p role="alert">{error}</p>}
      {data && (
        <>
          <h3>Import preview · {format.toUpperCase()} v1</h3>
          <p role="status">
            {data.items.length} new · {data.duplicates}{" "}
            {data.duplicates === 1 ? "duplicate" : "duplicates"} ·{" "}
            {data.items.filter((i) => i.overlap).length} overlapping ·{" "}
            {data.invalid} unsupported · {data.changed} changed IDs skipped
          </p>
          {data.ignored.length > 0 && (
            <p>
              Ignored fields ·{" "}
              {data.ignored.slice(0, 15).join(", ").slice(0, 300)}
            </p>
          )}
          <p>
            Imported blocks have fixed times. Overlaps start unchecked. Existing
            tasks stay unchanged.
          </p>
          <div className="file-rows">
            {data.items.map(({ task: t, overlap }) => (
              <label key={t.id}>
                <input
                  type="checkbox"
                  checked={checked.includes(t.id)}
                  onChange={(e) => {
                    setWrite(false);
                    setChecked(
                      e.target.checked
                        ? [...checked, t.id]
                        : checked.filter((k) => k !== t.id),
                    );
                  }}
                />
                {label(t)} · {t.kind}
                {t.done ? " · Completed" : ""}
                {overlap ? " · Overlap" : ""}
              </label>
            ))}
          </div>
          <label className="fixed">
            <input
              type="checkbox"
              disabled={!chosen.length}
              checked={write}
              onChange={(e) => setWrite(e.target.checked)}
            />
            Allow adding selected tasks
          </label>
          <div className="event-actions">
            <button onClick={cancel}>Cancel import</button>
            <button
              className="primary"
              disabled={saving || !write || !chosen.length}
              onClick={() => {
                if (write && chosen.length) apply(chosen);
              }}
            >
              Import {chosen.length} tasks
            </button>
          </div>
        </>
      )}
    </div>
  );
}
export function Rewards({ tasks, today }: { tasks: Task[]; today: string }) {
  const { current, best, active } = streaks(tasks, today);
  const total = tasks.filter((t) => t.done).length;
  const targets = [1, 5, 10, 25, 50, 100];
  const next = targets.find((n) => n > total);
  return (
    <section className="card memory">
      <h2>
        <Gift />
        Completion milestones
      </h2>
      <p>{total} completed in this workspace</p>
      <div className="week-stats">
        <div>
          <strong>{current} days</strong>Current streak
        </div>
        <div>
          <strong>{best} days</strong>Best streak
        </div>
        <div>
          <strong>{active}</strong>Active days
        </div>
      </div>
      <p>
        A day counts when at least one task scheduled for it is marked complete.
        Future dates are excluded from streaks. Today can still be in progress.
      </p>
      <h3>Badges</h3>
      <div className="week-badges">
        {[
          [1, "First step"],
          [3, "Three days in a row"],
          [7, "Seven days in a row"],
          [30, "Thirty days in a row"],
        ].map(([goal, title]) => (
          <span key={goal} className={best >= Number(goal) ? "earned" : ""}>
            {best >= Number(goal) ? "★ Earned" : "○ Locked"} · {title}
          </span>
        ))}
      </div>
      <h3>Task milestones</h3>
      {next && (
        <>
          <progress
            aria-label="Tasks toward next milestone"
            value={total}
            max={next}
          />
          <p>
            {next - total} to reach {next}
          </p>
        </>
      )}
      {targets
        .filter((n) => total >= n)
        .map((n) => (
          <p key={n}>★ {n} completed</p>
        ))}
      <small>
        Based on current completed tasks. Turn off in More → Modules.
      </small>
    </section>
  );
}
