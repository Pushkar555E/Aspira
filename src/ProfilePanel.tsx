import { useState, useRef, useEffect } from "react";
import {
  UserRound,
  MessagesSquare,
  NotebookPen,
  CalendarDays,
  Compass,
} from "lucide-react";
import {
  blank,
  benefits,
  prompts,
  fields,
  weekdays,
  validLearner,
  type Learner,
  type Field,
  type Busy,
} from "./learner";
import type { Modules } from "./modules";
import { download } from "./workspaces";
import type { View } from "./navigation";

type Page = Field | "timetable" | "budget" | "perks";
type Save = (profile?: Learner) => Promise<boolean>;
const groups: { title: string; keys: Page[]; module?: keyof Modules }[] = [
  { title: "Your direction", keys: ["name", "wishes", "ambition", "priority"] },
  { title: "Learning", keys: ["skills", "weak", "habits"], module: "Study" },
  { title: "College timetable", keys: ["timetable"] },
  {
    title: "Events and benefits",
    keys: ["city", "budget", "interests", "avoid", "perks", "swag"],
    module: "Discover",
  },
];
function Summary({ p }: { p: Learner }) {
  return (
    <dl className="profile-summary">
      {fields.map(
        (k) =>
          p[k] && (
            <div key={k}>
              <dt>{prompts[k][0]}</dt>
              <dd>{p[k]}</dd>
            </div>
          ),
      )}
      {p.budget !== undefined && (
        <div>
          <dt>Event budget</dt>
          <dd>{p.budget === 0 ? "Free only" : "₹" + p.budget}</dd>
        </div>
      )}
      {!!p.perks.length && (
        <div>
          <dt>Preferred benefits</dt>
          <dd>{p.perks.join(", ")}</dd>
        </div>
      )}
      {p.classes.map((b, i) => (
        <div key={i}>
          <dt>{b.days.map((n) => weekdays[n]).join(", ")}</dt>
          <dd>
            {b.start}–{b.end} · College
          </dd>
        </div>
      ))}
    </dl>
  );
}
function Timetable({
  rows,
  change,
}: {
  rows: Busy[];
  change: (rows: Busy[]) => void;
}) {
  const update = (i: number, patch: Partial<Busy>) =>
    change(rows.map((b, j) => (i === j ? { ...b, ...patch } : b)));
  return (
    <div>
      <p>
        Keep weekly classes out of suggested slots. Times follow this device (
        {Intl.DateTimeFormat().resolvedOptions().timeZone}). Existing tasks stay
        in place.
      </p>
      {rows.map((b, i) => (
        <fieldset className="weekly-class" key={i}>
          <legend>Class block {i + 1}</legend>
          <div className="profile-days">
            {weekdays.map((d, n) => (
              <label key={d} className="fixed">
                <input
                  type="checkbox"
                  checked={b.days.includes(n)}
                  onChange={(ev) =>
                    update(i, {
                      days: ev.target.checked
                        ? [...b.days, n].sort()
                        : b.days.filter((x) => x !== n),
                    })
                  }
                />
                {d}
              </label>
            ))}
          </div>
          <div className="event-fields">
            <label>
              Class starts
              <input
                type="time"
                value={b.start}
                onChange={(e) => update(i, { start: e.target.value })}
              />
            </label>
            <label>
              Class ends
              <input
                type="time"
                value={b.end}
                onChange={(e) => update(i, { end: e.target.value })}
              />
            </label>
          </div>
          <button
            className="danger"
            onClick={() => change(rows.filter((_, j) => i !== j))}
          >
            Remove block {i + 1}
          </button>
        </fieldset>
      ))}
      <button
        className="selected"
        disabled={rows.length >= 21}
        onClick={() =>
          change([
            ...rows,
            { days: [1, 2, 3, 4, 5], start: "10:00", end: "16:00" },
          ])
        }
      >
        <CalendarDays />
        Add class block
      </button>
    </div>
  );
}
export function ProfilePanel({
  value,
  space,
  save,
  saving,
  modules,
  go,
  initialMode,
  goal,
  backup,
  revision,
}: {
  value?: Learner;
  space: string;
  save: Save;
  saving: boolean;
  modules: Modules;
  go: (view: View) => void;
  initialMode: "home" | "guide" | "form";
  goal: (name: string) => void;
  backup: () => void;
  revision: number;
}) {
  const [draft, setDraft] = useState(value ?? blank);
  const [mode, setMode] = useState<"home" | "guide" | "form" | "review">(
    initialMode,
  );
  const [start, setStart] = useState(revision);
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (mode !== "home") heading.current?.focus();
  }, [mode, step]);
  const pages = groups.filter(
    (g) => !g.module || modules[g.module] || (!!value && mode === "form"),
  );
  const keys = pages.flatMap((g) => g.keys);
  const page = keys[step] ?? "name";
  const patch = (next: Partial<Learner>) => {
    setError("");
    setDraft({ ...draft, ...next });
  };
  function begin(next: "guide" | "form") {
    setStart(revision);
    setDraft(value ?? blank);
    setStep(0);
    setMode(next);
    setError("");
  }
  function cancel() {
    setMode("home");
    setDraft(value ?? blank);
    setError("");
  }
  const valid = (candidate = draft) => {
    if (validLearner(candidate)) return true;
    setError(
      "Select at least one weekday per class, use a later end on the same day and enter a whole budget from ₹0 to ₹10,000,000.",
    );
    return false;
  };
  function review() {
    if (valid()) setMode("review");
  }
  const question = (key: Page) =>
    key === "budget"
      ? "How much can you spend per event?"
      : key === "timetable"
        ? "When do you have classes?"
        : key === "perks"
          ? "Which benefits matter to you?"
          : prompts[key][1];
  function input(key: Page) {
    if (key === "timetable")
      return (
        <Timetable
          rows={draft.classes}
          change={(classes) => patch({ classes })}
        />
      );
    if (key === "budget")
      return (
        <label>
          Event budget (₹)
          <input
            type="number"
            min="0"
            max="10000000"
            step="1"
            placeholder="Leave blank for any fee"
            value={draft.budget ?? ""}
            onChange={(e) =>
              patch({
                budget:
                  e.target.value === "" ? undefined : Number(e.target.value),
              })
            }
          />
          <small>
            ₹0 starts Discover with Free only. Positive budgets need manual
            review because listings have no price amounts.
          </small>
        </label>
      );
    if (key === "perks")
      return (
        <fieldset>
          <legend>Preferred benefits</legend>
          <div className="profile-days">
            {benefits.map((k) => (
              <label key={k} className="fixed">
                <input
                  type="checkbox"
                  checked={draft.perks.includes(k)}
                  onChange={(e) =>
                    patch({
                      perks: e.target.checked
                        ? [...draft.perks, k]
                        : draft.perks.filter((b) => b !== k),
                    })
                  }
                />
                {k}
              </label>
            ))}
          </div>
          <small>
            Only current offers raise a listing’s rank. Specific swag wishes are
            notes.
          </small>
        </fieldset>
      );
    const [title, , placeholder] = prompts[key];
    const props = {
      value: draft[key] ?? "",
      placeholder,
      maxLength: key === "name" ? 48 : key === "city" ? 64 : 400,
    };
    const set = (v: string) => patch({ [key]: v.trim() ? v : undefined });
    return (
      <label>
        {title}
        {key === "name" || key === "city" ? (
          <input {...props} onChange={(e) => set(e.target.value)} />
        ) : (
          <textarea
            rows={mode === "guide" ? 4 : 2}
            {...props}
            onChange={(e) => set(e.target.value)}
          />
        )}
        {["weak", "interests", "avoid"].includes(key) && (
          <small>Separate subjects or keywords with commas.</small>
        )}
      </label>
    );
  }
  const empty =
    !fields.some((k) => draft[k]) &&
    !draft.classes.length &&
    !draft.perks.length &&
    draft.budget === undefined;
  if (mode !== "home" && revision !== start)
    return (
      <section className="card memory">
        <p role="alert">
          This workspace changed. Reopen your profile before saving.
        </p>
        <button onClick={cancel}>Use latest profile</button>
      </section>
    );
  return (
    <section className="card memory learner">
      {mode === "home" ? (
        <>
          <h2>
            <UserRound />
            {value ? "Your profile" : "Make Aspira yours"}
          </h2>
          <p>
            Optional and local to this workspace. Anyone using this browser
            profile can see your answers. Backups include them.
          </p>
          {value && (
            <>
              <strong>
                {value.paused
                  ? "Personalization paused · college blocks also paused"
                  : "Personalization on"}
              </strong>
              <Summary p={value} />
            </>
          )}
          <div className="event-actions">
            <button className="primary" onClick={() => begin("guide")}>
              <MessagesSquare />
              Guided setup
            </button>
            <button className="selected" onClick={() => begin("form")}>
              <NotebookPen />
              {value ? "Edit profile" : "Use a form"}
            </button>
            {!value && (
              <button onClick={() => go("Today")}>Skip for now</button>
            )}
          </div>
          {value && (
            <>
              <h2>Manage profile memory</h2>
              <p>
                Clear any field in Edit profile to forget it. Existing tasks,
                goals, assistant preferences and downloaded copies stay
                separate.
              </p>
              <div className="event-actions">
                <button
                  disabled={saving}
                  onClick={() => save({ ...value, paused: !value.paused })}
                >
                  {value.paused ? "Resume profile" : "Pause profile"}
                </button>
                <button
                  onClick={() =>
                    download(space + "-profile", { version: 1, profile: value })
                  }
                >
                  Export profile
                </button>
                <button
                  className="danger"
                  disabled={saving}
                  onClick={() => {
                    if (
                      confirm(
                        "Forget the profile and class blocks in this workspace? Saved tasks and goals stay unchanged.",
                      )
                    )
                      save();
                  }}
                >
                  Delete profile
                </button>
              </div>
            </>
          )}
          <h2>Next steps</h2>
          {value && !value.paused && modules.Study && modules.Assistant && (
            <p>
              Try “Plan my focus” in Assistant for a study slot based on your
              first practice subject or goal.
            </p>
          )}
          <div className="event-actions">
            {value && !value.paused && (value.priority || value.ambition) && (
              <button
                onClick={() =>
                  goal(
                    (value.priority || value.ambition || "")
                      .trim()
                      .slice(0, 100),
                  )
                }
              >
                Draft a goal
              </button>
            )}
            {modules.Study && (
              <button onClick={() => go("Study")}>Plan from a syllabus</button>
            )}
            {modules.Discover && (
              <button onClick={() => go("Discover")}>
                <Compass />
                Explore events
              </button>
            )}
            <button onClick={() => go("Modules")}>Choose modules</button>
            <button onClick={backup}>Restore a workspace</button>
          </div>
        </>
      ) : (
        <>
          <h2 ref={heading} tabIndex={-1}>
            {mode === "guide"
              ? "Guided setup · " + (step + 1) + " of " + keys.length
              : mode === "form"
                ? "Personal details"
                : "Review your profile"}
          </h2>
          <p>
            Only saved answers stay in this workspace. Avoid passwords and
            private identifiers. Leaving this page discards unsaved edits.
          </p>
          {mode === "guide" ? (
            <>
              <progress
                aria-label="Setup progress"
                max={keys.length}
                value={step + 1}
              />
              <p className="profile-question">
                <strong>Aspira</strong> · {question(page)}
              </p>
              {input(page)}
              <small>
                Guided prompts · No AI analysis. Skip keeps the previous answer.
              </small>
              <div className="event-actions">
                {step > 0 && (
                  <button
                    onClick={() => {
                      setStep(step - 1);
                      setError("");
                    }}
                  >
                    Back
                  </button>
                )}
                <button
                  onClick={() => {
                    const old = value ?? blank;
                    const field = page === "timetable" ? "classes" : page;
                    patch({ [field]: old[field] });
                    if (step === keys.length - 1) {
                      if (validLearner({ ...draft, [field]: old[field] }))
                        setMode("review");
                      else setMode("form");
                    } else setStep(step + 1);
                  }}
                >
                  Skip question
                </button>
                <button
                  className="primary"
                  onClick={() => {
                    const field = page === "timetable" ? "classes" : page;
                    if (step === keys.length - 1) review();
                    else if (valid({ ...blank, [field]: draft[field] }))
                      setStep(step + 1);
                  }}
                >
                  {step === keys.length - 1
                    ? "Review profile"
                    : "Next question"}
                </button>
                <button onClick={() => setMode("form")}>Switch to form</button>
              </div>
            </>
          ) : mode === "form" ? (
            <>
              <p>
                All fields are optional. Blank fields remove saved answers.
                Changes take effect after review.
              </p>
              {pages.map((g) => (
                <div key={g.title}>
                  <h3>{g.title}</h3>
                  <div className={g.keys.length === 1 ? "" : "profile-fields"}>
                    {g.keys.map((k) => (
                      <div key={k}>{input(k)}</div>
                    ))}
                  </div>
                </div>
              ))}
              <button className="primary" onClick={review}>
                Review profile
              </button>
            </>
          ) : (
            <>
              <Summary p={draft} />
              {empty ? (
                <p>
                  There are no answers to save. Use Delete profile to remove a
                  saved profile.
                </p>
              ) : (
                <p>
                  {draft.paused
                    ? "Your profile will remain paused."
                    : "Study suggestions will respect class times. Discover will apply your saved filters and rank title and benefit matches."}{" "}
                  Saving never moves existing tasks or registers you for events.
                </p>
              )}
              <button onClick={() => setMode("form")}>Edit answers</button>
              <button
                disabled={saving || empty}
                className="primary"
                onClick={async () => {
                  if (valid() && (await save(draft))) setMode("home");
                }}
              >
                Save profile
              </button>
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <button disabled={saving} onClick={cancel}>
            Cancel setup
          </button>
        </>
      )}
    </section>
  );
}
