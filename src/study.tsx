import { pagesForOCR, estimate } from "./syllabus";
import { personal, words } from "./learner";
import { useState, useRef, useEffect } from "react";
import { BookOpen, Download, Plus, Trash2 } from "lucide-react";
import {
  schedule,
  materialize,
  formatMinute,
  offset,
  monday,
  type Topic,
  type Term,
  type Source,
} from "./semester";
import { base, type Plan, type Settings, type Task, type Clock } from "./plan";

import { calendar } from "./calendar";

type Row = Topic & { confidence?: number; selected: boolean; key: string };
const makeRow = (t: Topic, selected = false): Row => ({
  ...t,
  selected,
  key: crypto.randomUUID(),
});
const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
type Props = {
  plan: Plan;
  clock: () => Clock;
  saving: boolean;
  commit: (
    tasks: Task[],
    notice: string,
    settings: Settings,
  ) => Promise<boolean>;
  show: (day: string) => void;
};
export function Study({ plan, clock, commit, show, saving }: Props) {
  const settings = plan.settings ?? base;
  const profile = personal(settings);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [first, setFirst] = useState(clock().day);
  const [exam, setExam] = useState(offset(clock().day, 90));
  const [days, setDays] = useState([1, 2, 3, 4, 5]);
  const [reserve, setReserve] = useState(60);
  const [daily, setDaily] = useState(Math.min(120, settings.limit));
  const [ordered, setOrdered] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [manual, setManual] = useState("");
  const [scan, setScan] = useState<{ file: File; count: number }>();
  const [pages, setPages] = useState("");
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  function draftRow(t: Topic, selected = false) {
    return makeRow(
      { ...t, minutes: estimate(t.title, profile?.weak).minutes },
      selected,
    );
  }
  async function runOCR() {
    if (!scan || reading || controller.current) return;
    const job = new AbortController();
    controller.current = job;
    setError("");
    setReading(true);
    try {
      const chosen = pagesForOCR(pages, scan.count);
      setNotice("Opening offline English OCR…");
      const { scanPages } = await import("./pdf");
      const result = await scanPages(scan.file, chosen, job.signal, (page) =>
        setNotice(
          "Reading page " + page + " of " + scan.count + " on this device…",
        ),
      );
      job.signal.throwIfAborted();
      const seen = new Set(
        rows.map((t) =>
          JSON.stringify([
            t.source?.digest,
            t.source?.page,
            t.title.trim().toLowerCase(),
          ]),
        ),
      );
      const additions = result.rows.filter((t) => {
        const key = JSON.stringify([
          t.source?.digest,
          t.source?.page,
          t.title.trim().toLowerCase(),
        ]);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      setRows((prev) => [...prev, ...additions.map((t) => draftRow(t))]);
      setNotice(
        [
          additions.length +
            " new OCR lines added for review. Check spelling and page numbers.",
          result.empty.length
            ? "No text recognized on pages " +
              result.empty.join(", ") +
              ". Enter missing topics manually."
            : "",
          result.truncated
            ? "Only the first 200 lines were read. Try fewer pages."
            : "",
        ].join(" "),
      );
    } catch (e) {
      setNotice(job.signal.aborted ? "OCR cancelled. Draft unchanged." : "");
      if (!job.signal.aborted)
        setError(
          e instanceof Error && e.message.startsWith("Choose up to five")
            ? e.message
            : "OCR could not read those pages. Try one page or enter topics manually.",
        );
    } finally {
      controller.current = null;
      setReading(false);
    }
  }
  const [reading, setReading] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [proposal, setProposal] = useState<ReturnType<typeof schedule>>();
  const locked = useRef(false);
  const topics = rows
    .filter((t) => t.selected)
    .map((t) => ({ ...t, title: t.title.trim() }));
  const term: Term = {
    title: title.trim(),
    first,
    exam,
    days,
    reserve,
    ordered,
    topics,
    daily,
  };
  function update(key: string, patch: Partial<Row>) {
    setRows((prev) =>
      prev.map((t) => (t.key === key ? { ...t, ...patch } : t)),
    );
  }
  async function importPDF(file: File) {
    setReading(true);
    setError("");
    setScan(undefined);
    setNotice("Reading on this device…");
    try {
      const { topics, blank, truncated, count } = await (
        await import("./pdf")
      ).extract(file);
      setScan({ file, count });
      setPages(blank.length ? blank.slice(0, 5).join(", ") : "1");
      if (!topics.length) {
        setNotice(
          "No readable text found. Try English OCR below or enter topics manually.",
        );
        return;
      }
      setRows((prev) => [...prev, ...topics.map((t) => draftRow(t))]);
      setNotice(
        [
          topics.length +
            " lines added for review. Check headings and page numbers.",
          blank.length
            ? "No text on pages " +
              blank.join(", ") +
              ". Try OCR for missing pages."
            : "",
          truncated
            ? "Only the first 200 lines were imported. Add missing topics manually."
            : "",
        ].join(" "),
      );
    } catch (e) {
      setNotice("");
      setError(
        e instanceof Error &&
          /^(Choose a PDF|Select a PDF|Use up to)/.test(e.message)
          ? e.message
          : "Could not read this PDF. Try an unlocked text PDF or enter topics manually.",
      );
    } finally {
      setReading(false);
    }
  }
  function preview() {
    setError("");
    if (manual.trim()) {
      setError("Add or remove the draft lines before previewing.");
      return;
    }
    try {
      setProposal(schedule(plan, term, clock()));
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function apply() {
    if (!proposal || locked.current || saving) return;
    locked.current = true;
    try {
      const next = schedule(plan, term, clock());
      if (
        proposal.rev !== next.rev ||
        JSON.stringify(next.blocks) !== JSON.stringify(proposal.blocks)
      ) {
        setProposal(next);
        setError(
          "Your schedule changed. Check the new preview before applying.",
        );
        return;
      }
      const saved = materialize(plan, term, next, () => crypto.randomUUID());
      if (await commit(saved.tasks, "Semester plan added", saved.settings)) {
        setRows([]);
        setScan(undefined);
        setTitle("");
        setOpen(false);
        setProposal(undefined);
        setNotice("");
        setError("");
        show(next.blocks[0].date);
      } else {
        setProposal(undefined);
        setError(
          "The plan was not saved. Check your workspace and preview again.",
        );
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      locked.current = false;
    }
  }
  return (
    <section className="card semester">
      <div className="row">
        <h2>
          <BookOpen />
          Semester planner
        </h2>
        <button
          className={open ? "selected" : "primary"}
          disabled={saving || reading}
          onClick={() => setOpen(!open)}
        >
          {open
            ? "Collapse"
            : rows.length || scan
              ? "Resume draft"
              : "Plan semester"}
        </button>
      </div>
      {profile?.classes.length ? (
        <small>Profile · Weekly class times are reserved.</small>
      ) : null}
      {profile?.habits && <p>Study habits · {profile.habits}</p>}
      {!open && (
        <p>
          Review a syllabus or enter topics, then reserve time for revision.
        </p>
      )}
      {open && !proposal && (
        <>
          <p>
            Drafts stay in this tab until you apply them. Switching workspace or
            reloading discards the draft.
          </p>
          <fieldset disabled={reading || saving}>
            <div className="term-fields">
              <label>
                Course name
                <input
                  value={title}
                  maxLength={80}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Data structures"
                />
              </label>
              <label>
                Start date
                <input
                  type="date"
                  min={clock().day}
                  value={first}
                  onChange={(e) => setFirst(e.target.value)}
                />
              </label>
              <label>
                Exam date
                <input
                  type="date"
                  value={exam}
                  onChange={(e) => setExam(e.target.value)}
                />
              </label>
              <label>
                Course min per day
                <input
                  type="number"
                  min="1"
                  max="1440"
                  value={daily || ""}
                  onChange={(e) => setDaily(+e.target.value)}
                />
              </label>
              <label>
                Revision minutes
                <input
                  type="number"
                  min="0"
                  value={reserve || ""}
                  placeholder="0"
                  onChange={(e) => setReserve(+e.target.value)}
                />
              </label>
            </div>
            <div className="study-days" role="group" aria-label="Study days">
              {weekdays.map((name, i) => (
                <button
                  key={i}
                  aria-pressed={days.includes(i)}
                  className={days.includes(i) ? "selected" : ""}
                  onClick={() =>
                    setDays(
                      days.includes(i)
                        ? days.filter((d) => d !== i)
                        : [...days, i],
                    )
                  }
                >
                  {name}
                </button>
              ))}
            </div>
            <p>
              Study before the exam date, from {formatMinute(settings.start)} to{" "}
              {formatMinute(settings.end)}. Calendar limits each day to{" "}
              {settings.limit} minutes. Revision uses the last available
              minutes.
            </p>
            <div className="term-fields imports">
              <label>
                Syllabus PDF
                <input
                  type="file"
                  accept=".pdf,application/pdf"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (f) importPDF(f);
                  }}
                />
                <small>
                  Local only · 15 MB · 100 pages. Only selected titles, file
                  references and schedule details are saved.
                </small>
              </label>
              <div>
                {profile?.weak && (
                  <button
                    className="selected"
                    type="button"
                    onClick={() =>
                      setManual(
                        [
                          ...new Set(
                            [
                              ...manual.split("\n"),
                              ...words(profile.weak),
                            ].filter(Boolean),
                          ),
                        ].join("\n"),
                      )
                    }
                  >
                    Use profile subjects
                  </button>
                )}
                <label>
                  Manual topics
                  <textarea
                    rows={3}
                    placeholder="One topic per line"
                    value={manual}
                    onChange={(e) => setManual(e.target.value)}
                  />
                </label>
                <button
                  className="selected"
                  disabled={!manual.trim()}
                  onClick={() => {
                    setRows([
                      ...rows,
                      ...manual
                        .split("\n")
                        .map((t) => t.trim())
                        .filter(Boolean)
                        .map((title) => draftRow({ title, minutes: 45 }, true)),
                    ]);
                    setManual("");
                    setError("");
                  }}
                >
                  <Plus />
                  Add topics
                </button>
              </div>
            </div>
          </fieldset>
          {scan && (
            <div className="ocr-panel">
              <h3>Read scanned pages</h3>
              <p>
                {scan.file.name} · {scan.count} pages. English print only. OCR
                runs offline. It can misread handwriting, columns and formulas.
              </p>
              <div className="row">
                <label>
                  Pages for OCR
                  <input
                    value={pages}
                    maxLength={32}
                    disabled={reading}
                    onChange={(e) => setPages(e.target.value)}
                  />
                </label>
                {reading ? (
                  <button onClick={() => controller.current?.abort()}>
                    Cancel OCR
                  </button>
                ) : (
                  <>
                    <button
                      className="selected"
                      disabled={saving}
                      onClick={runOCR}
                    >
                      Run English OCR
                    </button>
                    <button
                      onClick={() => {
                        setScan(undefined);
                        setNotice("PDF released. Review lines remain.");
                      }}
                    >
                      Release PDF
                    </button>
                  </>
                )}
              </div>
              <small>
                Up to five page numbers, separated by commas. OCR adds unchecked
                lines and skips exact repeats on the same page.
              </small>
            </div>
          )}
          <p role="status">{notice}</p>
          {!!rows.length && (
            <>
              <div className="row">
                <h2>Review topics</h2>
                <button
                  onClick={() =>
                    setRows(
                      rows.map((t) => ({
                        ...t,
                        selected: topics.length !== rows.length,
                      })),
                    )
                  }
                >
                  {topics.length === rows.length
                    ? "Deselect all"
                    : "Select all"}
                </button>
              </div>
              <small>
                Check each title and duration. Selected topics use list order
                and may split across gaps. Suggested minutes use listed
                durations, title keywords and practice subjects. Edit minutes
                directly to override.
              </small>
              <div className="topic-list">
                {rows.map((t, i) => {
                  const hint = estimate(t.title, profile?.weak);
                  return (
                    <div key={t.key} className="topic-row">
                      <label className="check">
                        <input
                          type="checkbox"
                          checked={t.selected}
                          aria-label={"Include topic " + (i + 1)}
                          onChange={(e) =>
                            update(t.key, { selected: e.target.checked })
                          }
                        />
                      </label>
                      <div>
                        <input
                          aria-label={"Topic " + (i + 1)}
                          value={t.title}
                          onChange={(e) =>
                            update(t.key, { title: e.target.value })
                          }
                        />
                        <small>
                          {t.source
                            ? t.source.name + " · p. " + t.source.page
                            : "Manual"}
                          {t.confidence !== undefined
                            ? " · OCR · page confidence " +
                              t.confidence +
                              "%" +
                              (t.confidence < 75 ? " · Check carefully" : "")
                            : ""}
                          {t.title.length > 100
                            ? " · Shorten to 100 characters"
                            : ""}
                        </small>
                        <small>
                          {hint.level} · {hint.minutes} min suggested ·{" "}
                          {hint.reason}
                        </small>
                      </div>
                      <label>
                        Minutes
                        <input
                          type="number"
                          min={1}
                          max={1440}
                          value={t.minutes || ""}
                          onChange={(e) =>
                            update(t.key, { minutes: +e.target.value })
                          }
                        />
                      </label>
                      <button
                        aria-label={"Remove topic " + (i + 1)}
                        onClick={() =>
                          setRows(rows.filter((x) => x.key !== t.key))
                        }
                      >
                        <Trash2 />
                      </button>
                    </div>
                  );
                })}
              </div>
              <label className="fixed">
                <input
                  type="checkbox"
                  checked={ordered}
                  onChange={(e) => setOrdered(e.target.checked)}
                />
                Require each block to be completed in order
              </label>
            </>
          )}
          <div className="row">
            <strong>
              {topics.length} selected ·{" "}
              {topics.reduce((n, t) => n + t.minutes, 0)} study min
            </strong>
            <button
              className="primary"
              disabled={!topics.length || reading || saving}
              onClick={preview}
            >
              Preview plan
            </button>
          </div>
        </>
      )}
      {open && proposal && (
        <>
          <h3>{term.title}</h3>
          <p>
            {topics.length} topics · {proposal.required} minutes including{" "}
            {reserve} for revision · {proposal.available} minutes available
            before {exam}
          </p>
          {!!proposal.shortfall && (
            <div role="alert">
              <strong>{proposal.shortfall} min short</strong>
              <p>
                Adjust the dates, days or workload. No tasks have been added.
              </p>
              {proposal.pending.map((n, i) =>
                n > 0 ? (
                  <div key={i}>
                    {topics[i].title} · {n} min unscheduled
                  </div>
                ) : null,
              )}
              {!!proposal.revisionMissing && (
                <div>Revision · {proposal.revisionMissing} min unscheduled</div>
              )}
            </div>
          )}
          <div className="topic-list">
            {proposal.blocks.map((b, i) => (
              <div key={i} className="study-block">
                <small>
                  {b.date} · {formatMinute(b.start)}–{formatMinute(b.end)}
                </small>
                <strong>{topics[b.topic]?.title ?? "Revision"}</strong>
                <span>{b.end - b.start} min</span>
              </div>
            ))}
          </div>
          <p>
            Applying creates a goal and {proposal.blocks.length} study blocks.
            Existing tasks stay in place. The exam date is a cutoff only.
          </p>
          <div className="row">
            <button
              disabled={saving}
              onClick={() => {
                setProposal(undefined);
                setError("");
              }}
            >
              Back to review
            </button>
            <button
              className="primary"
              disabled={!!proposal.shortfall || saving}
              onClick={apply}
            >
              Apply semester plan
            </button>
          </div>
        </>
      )}
      {open && error && <p role="alert">{error}</p>}
    </section>
  );
}

export function SourceLink({ source }: { source: Source }) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url.split("#")[0]);
    },
    [url],
  );
  return (
    <div className="source">
      <label>
        Source · {source.name} · p. {source.page}
        <small>Choose the original PDF to open this page.</small>
        <input
          type="file"
          accept="application/pdf"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            setError("");
            setUrl("");
            try {
              setUrl(await (await import("./pdf")).matchSource(file, source));
            } catch (e) {
              setError((e as Error).message);
            }
          }}
        />
      </label>
      {url && (
        <a href={url} target="_blank" rel="noopener noreferrer">
          Open page {source.page}
        </a>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

export function ExportCalendar({
  day,
  tasks,
  space,
}: {
  day: string;
  tasks: Task[];
  space: string;
}) {
  const first = monday(day),
    last = offset(first, 6);
  const week = tasks.filter((t) => t.date >= first && t.date <= last);
  const [error, setError] = useState("");
  const [alarms, setAlarms] = useState(false);
  function save(list: Task[], name: string) {
    try {
      const data = calendar(list, space, new Date(), alarms);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob([data], { type: "text/calendar;charset=utf-8" }),
      );
      a.download = "Aspira-" + name + ".ics";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <section className="exports">
      <small>
        {first} – {last} · {week.length} blocks
      </small>
      <label className="fixed">
        <input
          type="checkbox"
          checked={alarms}
          onChange={(e) => setAlarms(e.target.checked)}
        />
        Include reminder alarms
      </label>
      {alarms && (
        <small>
          Only future reminders on unfinished tasks. Import the file in a
          calendar that supports alarms. Its notifications and privacy settings
          apply. Later edits do not sync.
        </small>
      )}
      <button disabled={!week.length} onClick={() => save(week, first)}>
        <Download />
        Export week (.ics)
      </button>
      <button disabled={!tasks.length} onClick={() => save(tasks, "all")}>
        Export all (.ics)
      </button>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
