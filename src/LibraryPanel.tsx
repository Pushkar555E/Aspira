import { useState, useRef, useEffect } from "react";
import { BookOpen, Plus } from "lucide-react";
import { SourceLink } from "./study";
import type { LibraryNote, Task } from "./plan";
import type { Topic } from "./semester";
type Props = {
  tasks: Task[];
  notes: LibraryNote[];
  saving: boolean;
  save: (notes: LibraryNote[], message: string) => Promise<boolean>;
};
type Draft = { note: LibraryNote; original?: LibraryNote };
export function LibraryPanel({ tasks, notes, saving, save }: Props) {
  const [failure, report] = useState("");
  const [query, search] = useState("");
  const [tab, show] = useState("Notes");
  const [draft, set] = useState<Draft>();
  const [pdf, load] = useState<Topic[]>([]);
  const [status, tell] = useState("");
  const [busy, wait] = useState(false);
  const modal = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (draft && !modal.current?.open) modal.current?.showModal();
  }, [!!draft]);
  const term = query.trim().toLocaleLowerCase();
  const matches = (...parts: (string | undefined)[]) =>
    parts.some((p) => p?.toLocaleLowerCase().includes(term));
  const results = notes.filter((n) =>
    matches(
      n.title,
      n.body,
      n.source?.name,
      ...n.checks.map((c) => c.text),
      n.taskId ? tasks.find((t) => t.id === n.taskId)?.title : undefined,
    ),
  );
  const related = tasks.filter((t) => matches(t.title, t.source?.name, t.date));
  const lines = pdf.filter((t) => matches(t.title, t.source?.name));
  const note = draft?.note;
  const stale =
    !!draft?.original &&
    JSON.stringify(draft.original) !==
      JSON.stringify(notes.find((n) => n.id === note?.id));
  function create(data: Partial<LibraryNote> = {}) {
    set({
      note: {
        title: "",
        body: "",
        checks: [],
        template: false,
        ...data,
        id: crypto.randomUUID(),
      },
    });
  }
  function update(fields: Partial<LibraryNote>) {
    if (draft) set({ ...draft, note: { ...draft.note, ...fields } });
  }
  async function persist(values: LibraryNote[], message: string) {
    report("");
    const ok = await save(values, message);
    if (!ok) {
      report(
        "Could not save. Check for changes in another tab and available storage. Your saved data is unchanged.",
      );
      if (modal.current && !modal.current.open) modal.current.showModal();
    }
    return ok;
  }
  async function submit() {
    if (!note || stale || saving) return;
    const value = {
      ...note,
      title: note.title.trim(),
      checks: note.checks.map((c) => ({ ...c, text: c.text.trim() })),
    };
    if (
      await persist(
        draft.original
          ? notes.map((n) => (n.id === note.id ? value : n))
          : [value, ...notes],
        "Library entry saved",
      )
    ) {
      set(undefined);
      show(value.template ? "Templates" : "Notes");
      search("");
    }
  }
  async function read(file: File) {
    wait(true);
    load([]);
    tell("Reading on this device…");
    try {
      const { topics, truncated, blank } = await (
        await import("./pdf")
      ).extract(file);
      load(topics);
      tell(
        file.name +
          " · " +
          topics.length +
          " topic lines" +
          (truncated ? " · First 200 only" : "") +
          (blank.length ? " · Use Study for scanned pages." : ""),
      );
    } catch {
      tell("Choose an unlocked PDF up to 15 MB and 100 pages.");
    } finally {
      wait(false);
    }
  }
  const visible = results.filter((n) => n.template === (tab === "Templates"));
  const full = notes.length >= 300;
  return (
    <section className="card memory notebook">
      <div className="book-head">
        <h2>
          <BookOpen /> Library
        </h2>
        <button
          className="primary"
          disabled={full}
          onClick={() => create({ template: tab === "Templates" })}
        >
          <Plus size={17} />
          {tab === "Templates" ? "New template" : "New note"}
        </button>
      </div>
      <p>
        Notes stay in this workspace and its backups. Optional private sync
        includes them. Shared checklists exclude them.
      </p>
      {failure && !draft && <p role="alert">{failure}</p>}
      {full && (
        <p>300 entries saved. Export a backup before removing old entries.</p>
      )}
      <label className="book-search">
        Search the library
        <input
          type="search"
          placeholder="Search notes, tasks and PDF topics"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </label>
      <div className="event-actions">
        {[
          ["Notes", results.filter((n) => !n.template).length],
          ["Templates", results.filter((n) => n.template).length],
          ["Tasks", related.length],
          ["PDF", lines.length],
        ].map(([name, count]) => (
          <button
            key={name}
            aria-pressed={tab === name}
            onClick={() => show(String(name))}
          >
            {name} · {count}
          </button>
        ))}
      </div>
      {tab === "PDF" ? (
        <>
          <label className="book-search">
            Search a local syllabus
            <input
              type="file"
              accept="application/pdf"
              disabled={busy}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) read(file);
                e.target.value = "";
              }}
            />
          </label>
          <small>
            Reads up to 200 topic lines on this device. Only saved titles and
            page references persist.
          </small>
          <p role="status">{status}</p>
          {!!pdf.length && (
            <button
              onClick={() => {
                load([]);
                tell("");
              }}
            >
              Release PDF results
            </button>
          )}
          {lines.map((t, i) => (
            <article key={i}>
              <strong>{t.title}</strong>
              <p>Page {t.source?.page}</p>
              <button
                disabled={full}
                onClick={() =>
                  create({ title: t.title.slice(0, 100), source: t.source })
                }
              >
                Note on this page
              </button>
            </article>
          ))}
        </>
      ) : tab === "Tasks" ? (
        <>
          {!related.length && <p>No matching tasks.</p>}
          {related.map((t) => (
            <article key={t.id}>
              <div className="book-head">
                <strong>{t.title}</strong>
                <button
                  disabled={full}
                  onClick={() =>
                    create({ title: t.title, taskId: t.id, source: t.source })
                  }
                >
                  Add linked note
                </button>
              </div>
              <small>
                {t.date} · {t.done ? "Done" : "Open"}
              </small>
              {t.source && <SourceLink source={t.source} />}
            </article>
          ))}
        </>
      ) : (
        <>
          {!visible.length && (
            <p>
              {term
                ? "No matches here. Check the counts above for other results."
                : tab === "Templates"
                  ? "Save a note as a template to reuse its text and checklist."
                  : "Start a note or choose a task or PDF topic to keep its reference."}
            </p>
          )}
          {visible.map((n) => {
            const linked = tasks.find((t) => t.id === n.taskId);
            return (
              <article key={n.id}>
                <h3>{n.title}</h3>
                {n.taskId && (
                  <small>
                    {linked
                      ? "Linked task · " + linked.title + " · " + linked.date
                      : "Original task unavailable"}
                  </small>
                )}
                {n.body && <p className="book-body">{n.body}</p>}
                {n.checks.map((c, i) => (
                  <label key={i} className="book-check">
                    <input
                      type="checkbox"
                      disabled={saving || n.template}
                      checked={c.done}
                      onChange={() =>
                        persist(
                          notes.map((v) =>
                            v === n
                              ? {
                                  ...n,
                                  checks: n.checks.map((x, j) =>
                                    i === j ? { ...x, done: !x.done } : x,
                                  ),
                                }
                              : v,
                          ),
                          "Checklist updated",
                        )
                      }
                    />
                    {c.text}
                  </label>
                ))}
                {n.source && <SourceLink source={n.source} />}
                <div className="event-actions">
                  {n.template && (
                    <button
                      disabled={full}
                      className="primary"
                      onClick={() =>
                        create({
                          ...n,
                          template: false,
                          checks: n.checks.map((c) => ({ ...c, done: false })),
                        })
                      }
                    >
                      Use template
                    </button>
                  )}
                  <button
                    disabled={saving}
                    onClick={() => set({ note: n, original: n })}
                  >
                    Edit entry
                  </button>
                  <button
                    disabled={saving}
                    onClick={() => {
                      if (
                        confirm(
                          "Delete “" +
                            n.title +
                            "” from the library? Linked tasks will stay.",
                        )
                      )
                        persist(
                          notes.filter((v) => v !== n),
                          "Library entry deleted",
                        );
                    }}
                  >
                    Delete entry
                  </button>
                </div>
              </article>
            );
          })}
        </>
      )}
      {note && (
        <dialog
          ref={modal}
          aria-labelledby="entry-heading"
          onCancel={(e) => {
            if (saving) e.preventDefault();
            else set(undefined);
          }}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <h2 id="entry-heading">
              {draft.original ? "Edit entry" : "Library entry"}
            </h2>
            <label>
              Note title
              <input
                required
                maxLength={100}
                value={note.title}
                onChange={(e) => update({ title: e.target.value })}
              />
            </label>
            <label>
              Note text
              <textarea
                rows={5}
                maxLength={10000}
                value={note.body}
                onChange={(e) => update({ body: e.target.value })}
              />
            </label>
            {note.source && (
              <small>
                {note.source.name} · Page {note.source.page}
              </small>
            )}
            {note.checks.map((c, i) => (
              <div key={i} className="book-head">
                <label>
                  Item {i + 1}
                  <input
                    required
                    maxLength={200}
                    value={c.text}
                    onChange={(e) =>
                      update({
                        checks: note.checks.map((v, j) =>
                          j === i ? { ...v, text: e.target.value } : v,
                        ),
                      })
                    }
                  />
                </label>
                <button
                  type="button"
                  aria-label={"Remove item " + (i + 1)}
                  onClick={() =>
                    update({ checks: note.checks.filter((_, j) => i !== j) })
                  }
                >
                  Remove
                </button>
              </div>
            ))}
            <button
              type="button"
              disabled={note.checks.length >= 50}
              onClick={() =>
                update({ checks: [...note.checks, { text: "", done: false }] })
              }
            >
              Add checklist item
            </button>
            <label className="book-check">
              <input
                type="checkbox"
                checked={note.template}
                onChange={(e) => update({ template: e.target.checked })}
              />
              Save as template
            </label>
            {failure && <p role="alert">{failure}</p>}
            {stale && (
              <p role="alert">
                This entry changed elsewhere. Copy your draft before closing and
                reopen the latest entry.
              </p>
            )}
            <div className="event-actions">
              <button
                type="button"
                disabled={saving}
                onClick={() => set(undefined)}
              >
                Cancel
              </button>
              <button
                className="primary"
                disabled={
                  saving ||
                  stale ||
                  !note.title.trim() ||
                  note.checks.some((c) => !c.text.trim())
                }
              >
                Save entry
              </button>
            </div>
          </form>
        </dialog>
      )}
    </section>
  );
}
