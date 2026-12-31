import { useEffect, useRef, useState } from "react";
import { Sparkles, Send } from "lucide-react";
import { focusSlot, type Mode, type Answer } from "./assistant";
import {
  allowedContext,
  browserModel,
  english,
  instructions,
  parseSuggestion,
  responseConstraint,
  type Session,
  type Suggestion,
} from "./localAI";
import type { Clock, Plan, Task } from "./plan";

type Props = {
  plan: Plan;
  mode: Mode;
  clock: () => Clock;
  saving: boolean;
  commit: (tasks: Task[], notice: string) => Promise<boolean>;
  close: () => void;
};
type Turn = Suggestion & { question: string };
type Preview = { answer: Answer; rev: number; id: string };
export function LocalChat(props: Props) {
  const context = allowedContext(props.mode, props.plan.settings);
  return <SessionPanel key={context} {...props} context={context} />;
}
function SessionPanel({
  plan,
  mode,
  clock,
  saving,
  commit,
  close,
  context,
}: Props & { context: string }) {
  const [status, setStatus] = useState("checking");
  const [progress, setProgress] = useState(0);
  const [include, setInclude] = useState(false);
  const [draft, setDraft] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [preview, setPreview] = useState<Preview>();
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const session = useRef<Session | null>(null);
  const request = useRef<AbortController | null>(null);
  const log = useRef<HTMLDivElement>(null);
  const last = turns.at(-1);
  function stop() {
    const previous = session.current;
    session.current = null;
    request.current?.abort();
    request.current = null;
    previous?.destroy();
  }
  useEffect(() => {
    let live = true;
    async function check() {
      try {
        const state = await browserModel()?.availability(english);
        if (live)
          setStatus(
            state &&
              ["available", "downloadable", "downloading"].includes(state)
              ? state
              : "unavailable",
          );
      } catch {
        if (live) setStatus("unavailable");
      }
    }
    check();
    return () => {
      live = false;
      stop();
    };
  }, []);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [turns, busy]);
  function failed() {
    stop();
    setBusy(false);
    setPreview(undefined);
    setStatus("error");
  }
  async function start() {
    const model = browserModel();
    if (!model) {
      setStatus("unavailable");
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    const signal = controller.signal;
    setStatus("starting");
    try {
      const opened = await model.create({
        ...english,
        signal,
        initialPrompts: [
          {
            role: "system",
            content: instructions(mode, include ? context : ""),
          },
        ],
        monitor(m) {
          m.addEventListener("downloadprogress", (e) => {
            if (!signal.aborted)
              setProgress(Math.round((e as ProgressEvent).loaded * 100));
          });
        },
      });
      if (signal.aborted) {
        opened.destroy();
        return;
      }
      session.current = opened;
      setStatus("ready");
    } catch {
      if (!signal.aborted) failed();
    }
  }
  async function send() {
    const question = draft.trim(),
      model = session.current,
      signal = request.current?.signal;
    if (!question || !model || !signal || busy || saving) return;
    setNotice("");
    setBusy(true);
    setPreview(undefined);
    const timer = window.setTimeout(() => {
      if (!signal.aborted) failed();
    }, 90000);
    try {
      const raw = await model.prompt(question, { signal, responseConstraint });
      if (signal.aborted) return;
      const parsed = parseSuggestion(raw, mode);
      setTurns((t) => [...t.slice(-9), { question, ...parsed }]);
      setDraft("");
      setBusy(false);
    } catch {
      if (!signal.aborted) failed();
    } finally {
      window.clearTimeout(timer);
    }
  }
  function slot(id: string) {
    return focusSlot(
      plan,
      clock(),
      id,
      last!.topic,
      last!.minutes,
      "this suggestion",
    );
  }
  async function apply() {
    if (!preview || saving || !preview.answer.next) return;
    const fresh = slot(preview.id);
    setPreview(undefined);
    if (
      plan.rev !== preview.rev ||
      JSON.stringify(preview.answer) !== JSON.stringify(fresh)
    ) {
      setNotice("Your schedule or time changed. Preview again.");
      return;
    }
    const ok = await commit(preview.answer.next, "Study block added");
    setNotice(
      ok
        ? "Added to your calendar. Undo is available."
        : "Nothing added. Check your workspace.",
    );
    if (ok)
      setTurns((t) =>
        t.map((turn, i) =>
          i === t.length - 1 ? { ...turn, topic: "" } : turn,
        ),
      );
  }
  return (
    <section className="card chat local-chat">
      <div className="row">
        <h2>
          <Sparkles />
          Local AI · {mode}
        </h2>
        <button
          disabled={saving}
          onClick={() => {
            stop();
            close();
          }}
        >
          {status === "ready" ? "End AI chat" : "Back to commands"}
        </button>
      </div>
      {status === "ready" ? (
        <>
          <small>
            On device · English ·{" "}
            {include ? "Profile included" : "No profile shared"}. AI can make
            mistakes. Leaving Assistant clears this AI session.
          </small>
          <div
            ref={log}
            className="turns"
            role="log"
            aria-label="Local AI conversation"
          >
            {!last && (
              <p>
                {mode === "Study"
                  ? "What would you like to learn? Try “I’m behind on calculus and only have 25 minutes. Where should I start?”"
                  : "What kind of event would you like to attend? I can help you compare options you describe."}
              </p>
            )}
            {turns.map((t, i) => (
              <div key={i}>
                <div className="question">{t.question}</div>
                <div className="reply">
                  <strong>Local AI</strong>
                  <div className="model-text">{t.reply}</div>
                </div>
              </div>
            ))}
            {busy && <p>Thinking on this device…</p>}
          </div>
          {busy ? (
            <button
              onClick={() => {
                stop();
                close();
              }}
            >
              Stop and exit
            </button>
          ) : preview ? (
            <section className="proposal" aria-label="Study block preview">
              <h3>Review study block</h3>
              <p>{preview.answer.text}</p>
              {preview.answer.items?.map((item) => (
                <p key={item}>{item}</p>
              ))}
              <div className="chat-controls">
                <button onClick={() => setPreview(undefined)}>Cancel</button>
                {preview.answer.next && (
                  <button className="primary" disabled={saving} onClick={apply}>
                    Apply change
                  </button>
                )}
              </div>
            </section>
          ) : (
            <>
              {last?.topic && (
                <div className="chat-controls">
                  <span>
                    {last.topic} · {last.minutes} min
                  </span>
                  <button
                    disabled={saving}
                    className="selected"
                    onClick={() => {
                      const id = crypto.randomUUID();
                      setNotice("");
                      setPreview({ answer: slot(id), id, rev: plan.rev });
                    }}
                  >
                    Preview study block
                  </button>
                </div>
              )}
              <div role="status">{notice}</div>
              <form
                className="composer"
                onSubmit={(e) => {
                  e.preventDefault();
                  send();
                }}
              >
                <input
                  aria-label="Message local AI"
                  value={draft}
                  maxLength={1200}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Ask a question in English"
                />
                <button
                  aria-label="Send to local AI"
                  disabled={saving || !draft.trim()}
                  className="primary"
                >
                  <Send />
                </button>
              </form>
            </>
          )}
        </>
      ) : (
        <>
          <p>
            Use Chrome’s built-in model on this device. No account or API key.
            Aspira sends no chat to a server. Only this AI conversation and any
            profile details you select below go to the model. Files, tasks and
            command history stay out.
          </p>
          <p>
            Leaving Assistant clears the AI session. Calendar changes need your
            approval.
          </p>
          <div role="status">
            {status === "checking"
              ? "Checking browser support…"
              : status === "unavailable"
                ? "Local AI is unavailable here. Try a supported desktop Chrome installation or continue with offline commands."
                : status === "error"
                  ? "The local model stopped or returned an invalid reply. No change was made. Return to commands to try again."
                  : status === "starting"
                    ? "Preparing local AI · " + progress + "%"
                    : status === "available"
                      ? "Your browser reports the model is ready."
                      : "Chrome needs a model download that can use several GB. Use an unmetered connection. The model may remain on this device after you exit."}
          </div>
          {status === "error" && draft && <p className="question">{draft}</p>}
          {["available", "downloadable", "downloading"].includes(status) && (
            <>
              {context && (
                <div className="ai-context">
                  <label>
                    <input
                      type="checkbox"
                      checked={include}
                      onChange={(e) => setInclude(e.target.checked)}
                    />{" "}
                    Include these profile details for this chat
                  </label>
                  <dl>
                    {Object.entries(JSON.parse(context)).map(([key, v]) => (
                      <div key={key}>
                        <dt>{key}</dt>
                        <dd>{String(v)}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}
              <button className="primary" onClick={start}>
                {status === "available"
                  ? "Start local AI"
                  : "Download and start local AI"}
              </button>
            </>
          )}
        </>
      )}
    </section>
  );
}
