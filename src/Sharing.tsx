import { useState, useEffect, useRef } from "react";
import { Share2 } from "lucide-react";
import { SyncError } from "./cloud";
import {
  keys,
  newMember,
  type Member,
  ownerCode,
  send,
  project,
  type Role,
  type Board,
  type Item,
} from "./share";
import type { Task } from "./plan";
import { download } from "./workspaces";

const time = (m: number) =>
  String(Math.floor(m / 60)).padStart(2, "0") +
  ":" +
  String(m % 60).padStart(2, "0");
const when = (t: Item) => t.date + " · " + time(t.start) + "–" + time(t.end);
function List({ items }: { items: Item[] }) {
  return (
    <ul>
      {items.map((t, i) => (
        <li key={i}>
          {t.title} · {when(t)} · {t.done ? "Done" : "Open"}
        </li>
      ))}
    </ul>
  );
}
export function Sharing({ tasks, demo }: { tasks: Task[]; demo: boolean }) {
  const [label, nameInvite] = useState("");
  const [permission, choose] = useState<Role>("viewer");
  const [picked, pick] = useState<string[]>([]);
  const [role, setRole] = useState<Role>("viewer");
  const [preview, setPreview] = useState<Item[]>();
  const [code, setCode] = useState("");
  const [saved, save] = useState(false);
  const [board, setBoard] = useState<Board>();
  const [draft, edit] = useState<Item[]>([]);
  const [latest, compare] = useState<Board>();
  const [msg, say] = useState("");
  const [busy, wait] = useState(false);
  const job = useRef<AbortController | null>(null);
  useEffect(() => () => job.current?.abort(), []);
  const changed =
    board && JSON.stringify(board.items) !== JSON.stringify(draft);
  function close() {
    nameInvite("");
    choose("viewer");
    setBoard(undefined);
    compare(undefined);
    setPreview(undefined);
    edit([]);
    setCode("");
    save(false);
    pick([]);
    say("");
  }
  function open(value: Board) {
    setBoard(value);
    edit(value.items);
    compare(undefined);
    setPreview(undefined);
    save(false);
    say(
      value.items.length
        ? ""
        : "Unreadable checklist. The owner can still revoke access.",
    );
  }
  async function run(
    action: "read" | "create" | "replace" | "delete" | "manage",
    next?: Member[],
  ) {
    if (job.current) return;
    if (
      action === "delete" &&
      !confirm(
        "Delete this shared checklist and revoke every invitation to it? Private tasks stay unchanged.",
      )
    )
      return;
    const controller = new AbortController();
    job.current = controller;
    wait(true);
    say("");
    try {
      if (action === "manage") {
        const members = next ?? [
          ...board!.members!,
          await newMember(code.trim(), label.trim(), permission),
        ];
        const version = await send(
          code.trim(),
          "manage",
          controller.signal,
          board!.version,
          undefined,
          undefined,
          members,
        );
        setBoard({ ...board!, members, version: version as string });
        nameInvite("");
        choose("viewer");
        say(
          next
            ? "Access updated. Changes apply on the next request."
            : "Invitation created. Send only this person’s code.",
        );
        return;
      }
      const result = await send(
        code.trim(),
        action,
        controller.signal,
        board?.version,
        action === "create"
          ? preview
          : action === "replace"
            ? draft
            : undefined,
        role,
      );
      if (action === "delete") {
        close();
        say("Access revoked. Private tasks are unchanged.");
        return;
      }
      if (action === "read") {
        const incoming = result as Board;
        if (changed && incoming.version !== board?.version) {
          compare(incoming);
          say(
            "Another edit arrived. Your draft is still here. Download it before switching copies.",
          );
        } else if (changed) say("No newer copy. Your edits are still here.");
        else open(incoming);
      } else if (action === "create") {
        const original = await keys(code);
        open({
          members: [
            {
              grant: original.grant,
              label: "Original invitation",
              code: original.invite!,
              role,
            },
          ],
          items: preview!,
          access: "owner",
          role,
          version: result as string,
          invite: (await keys(code)).invite,
        });
        say("Checklist created. Send only the invitation code.");
      } else {
        setBoard({ ...board!, items: draft, version: result as string });
        say("Shared edits saved.");
      }
    } catch (e) {
      const status = e instanceof SyncError ? e.status : 0;
      say(
        status === 409
          ? "Checklist changed. Refresh to compare. Your draft is still here."
          : status === 404
            ? "Checklist unavailable. Check the code or ask the owner about access."
            : status === 403
              ? "Permission denied."
              : status === 429
                ? "Too many requests. Wait a minute and retry."
                : "Could not verify the request. Check your code and connection. Free storage may be unavailable.",
      );
    } finally {
      job.current = null;
      wait(false);
    }
  }
  return (
    <section className="card memory sync-panel sharing">
      <h2>
        <Share2 /> Shared checklists
      </h2>
      {demo || location.protocol !== "https:" ? (
        <p>
          Open a personal workspace on the hosted HTTPS site to share tasks.
        </p>
      ) : (
        <>
          <p>
            Share a separate copy. Changes here never update your private
            calendar. Anyone with an invitation can use or forward it.
          </p>
          <fieldset disabled={busy}>
            {board ? (
              <>
                <h3>
                  {board.access === "owner"
                    ? "Owner"
                    : board.access === "editor"
                      ? "Editor"
                      : "Viewer"}{" "}
                  · {draft.length} tasks
                </h3>
                {board.access === "owner" && board.members && (
                  <div className="invitations">
                    <h3>Invitations · {board.members.length}/10</h3>
                    <p>
                      Give each person a separate code. Removing a code blocks
                      everyone using it. Saved copies remain readable.
                    </p>
                    {board.members.map((m) => (
                      <div key={m.grant} className="share-task">
                        <strong>{m.label}</strong>
                        {m.code && (
                          <label>
                            {m.note ? m.label + " code" : "Invitation code"} (
                            {m.role})
                            <input
                              readOnly
                              value={m.code}
                              onFocus={(e) => e.target.select()}
                            />
                          </label>
                        )}
                        <div className="event-actions">
                          <button
                            disabled={changed || !!latest}
                            onClick={() => {
                              const role =
                                m.role === "viewer" ? "editor" : "viewer";
                              if (
                                confirm(
                                  "Change " +
                                    m.label +
                                    " to " +
                                    role +
                                    " for everyone with this code?",
                                )
                              )
                                run(
                                  "manage",
                                  board.members!.map((v) =>
                                    v === m ? { ...v, role } : v,
                                  ),
                                );
                            }}
                          >
                            Make {m.role === "viewer" ? "editor" : "viewer"}
                          </button>
                          <button
                            disabled={changed || !!latest}
                            onClick={() => {
                              if (
                                confirm(
                                  "Remove " +
                                    m.label +
                                    "? Other invitations stay active.",
                                )
                              )
                                run(
                                  "manage",
                                  board.members!.filter((v) => v !== m),
                                );
                            }}
                          >
                            Remove invitation
                          </button>
                        </div>
                      </div>
                    ))}
                    {changed && (
                      <p>Save your checklist edits before changing access.</p>
                    )}
                    {board.members.length < 10 && (
                      <div className="share-task">
                        <label>
                          Private invitation label
                          <input
                            maxLength={40}
                            value={label}
                            placeholder="Study partner"
                            onChange={(e) => nameInvite(e.target.value)}
                          />
                        </label>
                        <label>
                          New invitation role
                          <select
                            value={permission}
                            onChange={(e) => choose(e.target.value as Role)}
                          >
                            <option value="viewer">Viewer</option>
                            <option value="editor">Editor</option>
                          </select>
                        </label>
                        <button
                          disabled={
                            changed ||
                            !!latest ||
                            !label.trim() ||
                            board.members.some(
                              (m) =>
                                m.label.toLowerCase() ===
                                label.trim().toLowerCase(),
                            )
                          }
                          onClick={() => run("manage")}
                        >
                          Create invitation
                        </button>
                      </div>
                    )}
                  </div>
                )}
                <p>
                  Times follow the original clock. Refresh to see changes.
                  Leaving this page clears codes and unsaved edits.
                </p>
                {board.access === "viewer" ? (
                  <List items={draft} />
                ) : (
                  draft.map((t, i) => (
                    <div className="share-task" key={i}>
                      <label>
                        Task {i + 1} · {when(t)}
                        <input
                          maxLength={100}
                          value={t.title}
                          onChange={(e) =>
                            edit(
                              draft.map((v, j) =>
                                i === j ? { ...v, title: e.target.value } : v,
                              ),
                            )
                          }
                        />
                      </label>
                      <label className="fixed">
                        <input
                          type="checkbox"
                          checked={t.done}
                          onChange={() =>
                            edit(
                              draft.map((v, j) =>
                                i === j ? { ...v, done: !v.done } : v,
                              ),
                            )
                          }
                        />
                        Done
                      </label>
                    </div>
                  ))
                )}
                {latest && (
                  <>
                    <h3>Newer shared copy</h3>
                    <List items={latest.items} />
                    <button
                      onClick={() => {
                        if (
                          confirm(
                            "Discard this draft and load the newer checklist?",
                          )
                        )
                          open(latest);
                      }}
                    >
                      Load newer copy
                    </button>
                  </>
                )}
                <div className="event-actions">
                  {board.access !== "viewer" && (
                    <button
                      className="primary"
                      disabled={
                        !changed ||
                        !!latest ||
                        draft.some((t) => !t.title.trim())
                      }
                      onClick={() => run("replace")}
                    >
                      Save shared edits
                    </button>
                  )}
                  <button onClick={() => run("read")}>Refresh checklist</button>
                  {changed && (
                    <button onClick={() => download("checklist-draft", draft)}>
                      Download draft (unencrypted)
                    </button>
                  )}
                  <button
                    onClick={() => {
                      if (!changed || confirm("Discard unsaved edits?"))
                        close();
                    }}
                  >
                    Close checklist
                  </button>
                  {board.access === "owner" && (
                    <button onClick={() => run("delete")}>
                      Delete checklist for everyone
                    </button>
                  )}
                </div>
              </>
            ) : preview ? (
              <>
                <h3>Review · {role} access</h3>
                <List items={preview} />
                <p>
                  Save this owner code privately to reopen or revoke the
                  checklist. There is no reset. Only the selected fields above
                  will be encrypted and uploaded.
                </p>
                <label>
                  Owner code
                  <input
                    readOnly
                    value={code}
                    onFocus={(e) => e.target.select()}
                  />
                </label>
                <label className="fixed">
                  <input
                    type="checkbox"
                    checked={saved}
                    onChange={(e) => save(e.target.checked)}
                  />
                  I saved my owner code
                </label>
                <div className="event-actions">
                  <button
                    className="primary"
                    disabled={!saved}
                    onClick={() => run("create")}
                  >
                    Upload checklist
                  </button>
                  <button onClick={close}>Cancel</button>
                </div>
              </>
            ) : (
              <>
                <h3>Open a checklist</h3>
                <label>
                  Invitation or owner code
                  <input
                    type="password"
                    autoComplete="off"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                  />
                </label>
                <button disabled={!code.trim()} onClick={() => run("read")}>
                  Open checklist
                </button>
                <h3>Share selected tasks</h3>
                <p>
                  Choose up to 30 tasks. Viewers can read them. Editors can also
                  rename tasks and mark them done.
                </p>
                {!tasks.length && <p>Add a task to your private plan first.</p>}
                <div className="share-picker">
                  {tasks.map((t) => (
                    <label className="fixed" key={t.id}>
                      <input
                        type="checkbox"
                        checked={picked.includes(t.id)}
                        disabled={picked.length >= 30 && !picked.includes(t.id)}
                        onChange={(e) =>
                          pick(
                            e.target.checked
                              ? [...picked, t.id]
                              : picked.filter((id) => id !== t.id),
                          )
                        }
                      />
                      <span>
                        {t.title}
                        <br />
                        <small>{when(t)}</small>
                      </span>
                    </label>
                  ))}
                </div>
                <label>
                  Invitation access
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as Role)}
                  >
                    <option value="viewer">Viewer</option>
                    <option value="editor">Editor</option>
                  </select>
                </label>
                <button
                  className="primary"
                  disabled={!picked.length}
                  onClick={() => {
                    setPreview(
                      tasks.filter((t) => picked.includes(t.id)).map(project),
                    );
                    setCode(ownerCode());
                    say("");
                  }}
                >
                  Review selection ({picked.length})
                </button>
              </>
            )}
          </fieldset>
          <p role="status">{busy ? "Connecting…" : msg}</p>
        </>
      )}
    </section>
  );
}
