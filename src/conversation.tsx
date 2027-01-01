import { localInstant } from "./discovery";
import { LocalChat } from "./LocalChat";
import { initialModules } from "./modules";
import { useState, useRef, useEffect } from "react";
import { Bot, Send, Brain, Bell } from "lucide-react";
import {
  active,
  defaults,
  respond,
  reminderAt,
  describe,
  type Preferences,
  type Answer,
  type Mode,
} from "./assistant";
import type { Task, Plan, Clock } from "./plan";
import type { View } from "./navigation";
import { download } from "./workspaces";

type Save = (preferences: Preferences) => Promise<boolean>;
type Props = {
  visible: boolean;
  plan: Plan;
  day: string;
  clock: () => Clock;
  go: (v: View) => void;
  review: () => void;
  conflict: boolean;
  saving: boolean;
  save: Save;
  commit: (tasks: Task[], notice: string) => Promise<boolean>;
};
type Turn = { question: string; answer: Answer; name: string };
type Pending = Turn & { rev: number; mode: Mode; day: string; id: string };
export function Conversation({
  visible,
  plan,
  day,
  clock,
  go,
  review,
  conflict,
  saving,
  save,
  commit,
}: Props) {
  const modules = plan.settings?.modules ?? initialModules;
  const [mode, setMode] = useState<Mode>(modules.Study ? "Study" : "Discover");
  const [ai, setAI] = useState(false);
  useEffect(() => {
    if (!visible) setAI(false);
  }, [visible]);
  const [draft, setDraft] = useState("");
  const [history, setHistory] = useState<Turn[]>([]);
  const [pending, setPending] = useState<Pending>();
  const end = useRef<HTMLDivElement>(null);
  const memory = plan.settings?.assistant ?? defaults;
  const prefs = active(memory);
  const hi = prefs.language === "Hindi";
  const examples =
    mode === "Study"
      ? [
          "Show my day",
          "What's next?",
          "I have 30 minutes today",
          ...(plan.settings?.learner && !plan.settings.learner.paused
            ? ["Plan my focus"]
            : []),
          "Help",
        ]
      : ["Show events", "Find events about cloud", "Help"];
  const name = prefs.name;
  useEffect(() => {
    const box = end.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [history, pending]);
  function record(turn: Turn, notice?: string) {
    const { question, name } = turn;
    const { text, items } = turn.answer;
    setHistory((h) => [
      ...h.slice(-9),
      {
        question,
        name,
        answer: { text: notice ?? text, items: notice ? undefined : items },
      },
    ]);
    setPending(undefined);
  }
  async function ask(question: string) {
    if (!question.trim() || saving || pending) return;
    const id = crypto.randomUUID();
    const answer = respond(question, mode, plan, day, clock(), id);
    const turn = { question, answer, name, rev: plan.rev, id, mode, day };
    setDraft("");
    if (answer.preference && answer.auto) {
      record(
        turn,
        (await save(answer.preference))
          ? "Saved automatically. " + answer.text
          : "Could not save. Please retry.",
      );
    } else if (answer.next || answer.preference) setPending(turn);
    else record(turn);
  }
  async function apply() {
    if (!pending || saving) return;
    const { question, mode, rev, id, answer } = pending;
    const fresh = respond(question, mode, plan, day, clock(), id);
    if (
      rev !== plan.rev ||
      day !== pending.day ||
      JSON.stringify(fresh) !== JSON.stringify(answer)
    ) {
      record(
        pending,
        "The plan or time changed. Please ask again for an updated preview.",
      );
      return;
    }
    const success = answer.preference
      ? await save(answer.preference)
      : await commit(answer.next!, "Assistant change applied");
    record(
      pending,
      success
        ? (answer.preference ? "Preference saved. " : "Applied. ") + answer.text
        : "Nothing applied. Please review your workspace.",
    );
  }
  function clear() {
    setHistory([]);
    setPending(undefined);
    setDraft("");
  }
  if (ai && visible)
    return (
      <LocalChat
        mode={mode}
        plan={plan}
        clock={clock}
        commit={commit}
        saving={saving}
        close={() => setAI(false)}
      />
    );
  return (
    <section className="card chat">
      <div className="row">
        <h2>
          <Bot />
          On-device planner
        </h2>
        <button aria-label="Manage memory" onClick={() => go("Memory")}>
          <Brain />
          Memory{memory.paused ? " paused" : ""}
        </button>
      </div>
      <small>
        Rules only · AI off · English commands · Chat clears on reload or
        workspace switch.
      </small>
      <div className="chat-controls">
        {(["Study", "Discover"] as Mode[])
          .filter((m) => modules[m])
          .map((m) => (
            <button
              key={m}
              aria-label={m + " mode"}
              disabled={!!pending || saving}
              aria-pressed={mode === m}
              className={mode === m ? "selected" : ""}
              onClick={() => setMode(m)}
            >
              {m}
            </button>
          ))}
        <button disabled={!!pending || saving} onClick={() => setAI(true)}>
          Local AI
        </button>
        {mode === "Study" && conflict && (
          <button disabled={!!pending} className="selected" onClick={review}>
            Review conflict
          </button>
        )}
        <button onClick={clear} disabled={saving}>
          Clear chat
        </button>
      </div>
      <div className="turns" role="log" aria-label="Conversation" ref={end}>
        <div className="reply">
          <strong>{name}</strong>
          <div>
            {prefs.tone === "Friendly" && (hi ? "नमस्ते! " : "Hi! ")}
            {mode === "Study"
              ? hi
                ? "आज के काम देखें या बदलाव का प्रस्ताव माँगें।"
                : "Check your agenda or preview a change."
              : hi
                ? "अपने सहेजे गए कार्यक्रम खोजें।"
                : "Search upcoming events saved in your workspace."}
          </div>
          {prefs.detail === "Detailed" && (
            <small>
              {mode === "Study"
                ? "“Show my day” uses the selected date. “Today” means the current local date. Use a unique task name for changes."
                : "No web monitoring or registration. Event searches use titles only."}
            </small>
          )}
        </div>
        {(prefs.minutes || prefs.interest) && (
          <small>
            {mode === "Study"
              ? "Default study block · " + (prefs.minutes ?? 30) + " min"
              : "Title filter · " + (prefs.interest ?? "All events")}
          </small>
        )}
        {history.map((turn, i) => (
          <div key={i}>
            <div className="question">{turn.question}</div>
            <div className="reply">
              <strong>{turn.name}</strong>
              <div>{turn.answer.text}</div>
              {turn.answer.items?.map((item, j) => (
                <div className="answer-line" key={j}>
                  {item}
                </div>
              ))}
            </div>
          </div>
        ))}
        {pending && <div className="question">{pending.question}</div>}
      </div>
      {pending ? (
        <section className="proposal" aria-label="Change preview">
          <h2>
            {pending.answer.preference
              ? "Remember this preference?"
              : "Review change"}
          </h2>
          <p>{pending.answer.text}</p>
          {pending.answer.items?.map((line, i) => (
            <div className="answer-line" key={i}>
              {line}
            </div>
          ))}
          <div className="row">
            <button
              disabled={saving}
              onClick={() => record(pending, "Cancelled. Nothing changed.")}
            >
              {pending.answer.preference ? "Reject" : "Cancel"}
            </button>
            <button className="primary" disabled={saving} onClick={apply}>
              {pending.answer.preference ? "Remember" : "Apply change"}
            </button>
          </div>
        </section>
      ) : (
        <>
          <div className="chat-controls">
            {examples.map((q) => (
              <button key={q} disabled={saving} onClick={() => ask(q)}>
                {q}
              </button>
            ))}
          </div>
          <form
            className="composer"
            onSubmit={(e) => {
              e.preventDefault();
              ask(draft);
            }}
          >
            <input
              aria-label="Message assistant"
              maxLength={300}
              placeholder={
                mode === "Study"
                  ? "Move Reading to 8 PM"
                  : "Find events about cloud"
              }
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
            <button
              aria-label="Send"
              className="primary"
              disabled={!draft.trim() || saving}
            >
              <Send />
            </button>
          </form>
        </>
      )}
    </section>
  );
}

export function Memory({
  saved,
  save,
  saving,
  space,
}: {
  saved: Preferences;
  save: Save;
  saving: boolean;
  space: string;
}) {
  const [form, setForm] = useState(saved);
  const change = (patch: Partial<Preferences>) =>
    setForm((v) => ({ ...v, ...patch }));
  const choose = (
    label: string,
    key: "tone" | "detail" | "language" | "policy",
    options: string[],
  ) => (
    <label>
      {label}
      <select
        value={form[key]}
        onChange={(e) => change({ [key]: e.target.value })}
      >
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </label>
  );
  return (
    <section className="card memory">
      <h2>
        <Brain />
        Assistant preferences
      </h2>
      <p>
        Only this workspace uses these preferences. Pausing uses the default
        assistant and stops new memories. Chat history stays out of backups.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!form.name.trim()) return;
          save({
            ...form,
            name: form.name.trim(),
            interest: form.interest?.trim() || undefined,
          });
        }}
      >
        <fieldset disabled={saving}>
          <label className="fixed">
            <input
              type="checkbox"
              checked={form.paused}
              onChange={(e) => change({ paused: e.target.checked })}
            />
            Pause memory
          </label>
          <div className="memory-fields">
            <label>
              Assistant name
              <input
                required
                pattern=".*[^ ].*"
                maxLength={32}
                value={form.name}
                onChange={(e) => change({ name: e.target.value })}
              />
            </label>
            {choose("Tone", "tone", ["Friendly", "Direct"])}
            {choose("Detail", "detail", ["Brief", "Detailed"])}
            {choose("Greeting and summary language", "language", [
              "English",
              "Hindi",
            ])}
          </div>
          <small>Commands, controls and safety messages use English.</small>
          <h2>Saved preferences</h2>
          <small>
            Clear a field and save to forget that preference. Saving here clears
            the current chat. Exported files keep their original contents.
          </small>
          <div className="memory-fields">
            <label>
              Study minutes per new assistant task
              <input
                type="number"
                min="1"
                max="240"
                placeholder="Default 30"
                value={form.minutes ?? ""}
                onChange={(e) =>
                  change({
                    minutes: e.target.value ? +e.target.value : undefined,
                  })
                }
              />
            </label>
            <label>
              Discover title keyword
              <input
                maxLength={60}
                placeholder="All events"
                value={form.interest ?? ""}
                onChange={(e) => change({ interest: e.target.value })}
              />
            </label>
            {choose("Saving preferences", "policy", [
              "Manual",
              "Review",
              "Automatic",
            ])}
          </div>
          <p>
            Manual uses this form only. Review asks before saving. Automatic
            saves only explicit “I prefer 45 minute sessions” or “I prefer
            events about cloud” requests. No other topics are remembered.
          </p>
          <div className="chat-controls">
            <button className="primary">Save preferences</button>
            <button
              type="button"
              onClick={() => download(space + "-preferences", saved)}
            >
              Export saved preferences
            </button>
            <button
              type="button"
              className="danger"
              onClick={async () => {
                if (
                  confirm(
                    "Forget all saved preferences and reset the assistant for this workspace?",
                  )
                ) {
                  if (await save(defaults)) setForm(defaults);
                }
              }}
            >
              Forget all
            </button>
          </div>
        </fieldset>
      </form>
    </section>
  );
}

export function Inbox({
  study,
  tasks,
  open,
  now,
}: {
  tasks: Task[];
  open: (t: Task) => void;
  now: Date;
  study: boolean;
}) {
  const missed = study
    ? tasks.filter((t) => {
        const end = localInstant(t.date, t.end);
        return (
          t.kind === "Study" && !t.done && end <= +now && +now - end < 86400000
        );
      })
    : [];
  const reminders = tasks
    .flatMap((t) => {
      const at = reminderAt(t);
      return at ? [{ t, at }] : [];
    })
    .sort((a, b) => +a.at - +b.at);
  return (
    <section className="card memory">
      <h2>
        <Bell />
        Task reminders
      </h2>
      <p>
        Reminders appear here while Aspira is open. They follow moved tasks and
        disappear on completion.
      </p>
      {!!missed.length && (
        <>
          <h3>Unfinished study in the last 24 hours</h3>
          {missed.map((t) => (
            <button key={t.id} className="reminder" onClick={() => open(t)}>
              {describe(t)}
            </button>
          ))}
        </>
      )}
      {!reminders.length && (
        <p>No reminders yet. Add one in a task or ask the assistant.</p>
      )}
      {reminders.map(({ t, at }) => (
        <button className="reminder" key={t.id} onClick={() => open(t)}>
          <strong>
            {at <= now ? "Due" : "Upcoming"} · {at.toLocaleString()}
          </strong>
          <span>{describe(t)}</span>
        </button>
      ))}
    </section>
  );
}
