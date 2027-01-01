import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Cloud } from "lucide-react";
import {
  direction,
  newKey,
  requestCloud,
  snapshot,
  SyncError,
  unlock,
  type Account,
  type Remote,
} from "./cloud";
import type { Plan } from "./plan";
import { archive, type Profile } from "./storage";
import { download } from "./workspaces";

type Props = {
  visible: boolean;
  profile: Profile;
  plan: Plan;
  saving: boolean;
  preserve: (p: Plan) => Promise<string>;
  apply: (p: Plan) => Promise<boolean>;
  backup: () => void;
  open: () => void;
};
type Session = { account: Account; version: string; base?: string };
const summary = (p: Plan) =>
  p.tasks.length +
  " tasks · " +
  p.tasks.filter((t) => t.done).length +
  " done · " +
  (p.settings?.goals.length ?? 0) +
  " goals · " +
  (p.settings?.notes?.length ?? 0) +
  " library entries · " +
  (p.settings?.listings?.length ?? 0) +
  " events";
function explain(error: unknown) {
  const status = error instanceof SyncError ? error.status : 0;
  if (status === 404)
    return "No cloud copy found. Check the key or whether this account was deleted.";
  if (status === 409)
    return "Cloud copy changed. Check again to review both versions.";
  if (status === 413)
    return "This workspace exceeds the 256 KB sync limit. Use a local backup.";
  if (status === 429) return "Too many checks. Wait a minute before retrying.";
  if (status === 503)
    return "Cloud storage unavailable or out of free quota. Local data is unchanged.";
  return "Could not verify the cloud copy. Check your key and connection. Local data is unchanged.";
}
export function SyncPanel({
  visible,
  profile,
  plan,
  saving,
  preserve,
  apply,
  backup,
  open,
}: Props) {
  const [session, setSession] = useState<Session>();
  const [review, setReview] = useState<Remote>();
  const [code, setCode] = useState("");
  const [creating, setCreating] = useState(false);
  const [saved, setSaved] = useState(false);
  const [auto, setAuto] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const job = useRef<AbortController | null>(null);
  const revision = useRef(plan.rev);
  useEffect(() => {
    revision.current = plan.rev;
  }, [plan.rev]);
  useEffect(() => () => job.current?.abort(), []);
  function clearKey() {
    setCode("");
    setCreating(false);
    setSaved(false);
  }
  useEffect(() => {
    if (!visible) clearKey();
  }, [visible]);
  function disconnect() {
    job.current?.abort();
    setSession(undefined);
    setAuto(false);
    setReview(undefined);
    clearKey();
    setMessage("Signed out. Local workspace retained.");
  }
  async function run(fn: (signal: AbortSignal) => Promise<void>) {
    if (saving || job.current) return;
    const c = new AbortController();
    job.current = c;
    setBusy(true);
    try {
      await fn(c.signal);
    } catch (e) {
      if (!c.signal.aborted) {
        setMessage(explain(e));
        setAuto(false);
        if (e instanceof SyncError && e.status === 409) setReview(undefined);
      }
    } finally {
      job.current = null;
      setBusy(false);
    }
  }
  function ensure(signal: AbortSignal) {
    signal.throwIfAborted();
    if (revision.current !== plan.rev) throw new SyncError(409);
  }
  function synced(
    account: Account,
    version: string,
    base: string,
    note = "Copies match.",
  ) {
    setSession({ account, version, base });
    setReview(undefined);
    clearKey();
    setMessage(note + " " + new Date().toLocaleTimeString());
  }
  async function read(account: Account, signal: AbortSignal): Promise<Remote> {
    const { version, plan: remote } = await requestCloud(
      account,
      "read",
      signal,
    );
    if (!remote) throw Error();
    return { version, plan: remote };
  }
  async function check(account: Account, signal: AbortSignal) {
    const remote = await read(account, signal);
    ensure(signal);
    const local = snapshot(plan);
    const next = direction(local, snapshot(remote.plan), session?.base);
    if (next === "equal") synced(account, remote.version, local);
    else if (next === "push") {
      const result = await requestCloud(
        account,
        "replace",
        signal,
        remote.version,
        local,
      );
      signal.throwIfAborted();
      synced(account, result.version, local, "Uploaded encrypted copy.");
    } else {
      clearKey();
      setSession({ account, version: remote.version, base: session?.base });
      setReview(remote);
      setAuto(false);
      setMessage(
        next === "pull"
          ? "New cloud changes are ready for review."
          : "Copies differ. Both are unchanged. Choose which to keep here.",
      );
    }
  }
  function connect() {
    void run(async (signal) => {
      const account = await unlock(code.trim());
      ensure(signal);
      if (!creating) return check(account, signal);
      const local = snapshot(plan);
      const result = await requestCloud(
        account,
        "create",
        signal,
        undefined,
        local,
      );
      signal.throwIfAborted();
      synced(account, result.version, local, "Cloud account created.");
    });
  }
  function sync() {
    if (session) void run((signal) => check(session.account, signal));
  }
  function choose(cloud: boolean) {
    if (!session || !review) return;
    const label = cloud
      ? "Use the cloud copy in this workspace? The current local plan will be saved separately."
      : "Replace the cloud copy with this workspace? The current cloud plan will be saved separately on this device.";
    if (!confirm(label)) return;
    void run(async (signal) => {
      const latest = await read(session.account, signal);
      ensure(signal);
      if (latest.version !== review.version) throw new SyncError(409);
      const name = await preserve(cloud ? plan : latest.plan);
      ensure(signal);
      const note = "Other copy saved locally as " + name + ".";
      if (cloud) {
        if (!(await apply(latest.plan))) {
          setMessage("Could not update this workspace. " + note);
          return;
        }
        signal.throwIfAborted();
        synced(session.account, latest.version, snapshot(latest.plan), note);
      } else {
        const text = snapshot(plan);
        const result = await requestCloud(
          session.account,
          "replace",
          signal,
          latest.version,
          text,
        );
        signal.throwIfAborted();
        synced(session.account, result.version, text, note);
      }
    });
  }
  const tick = useEffectEvent(() => {
    if (
      session &&
      auto &&
      !review &&
      !saving &&
      !document.hidden &&
      navigator.onLine
    )
      sync();
  });
  useEffect(() => {
    if (!auto) return;
    const id = setInterval(() => tick(), 300000);
    window.addEventListener("online", tick);
    return () => {
      clearInterval(id);
      window.removeEventListener("online", tick);
    };
  }, [auto]);
  const dirty = !!session && session.base !== snapshot(plan);
  useEffect(() => {
    if (!auto || !dirty || saving || review || busy) return;
    const id = setTimeout(() => tick(), 15000);
    return () => clearTimeout(id);
  }, [auto, dirty, saving, review, plan.rev, busy]);
  if (!visible)
    return session &&
      (review || (!auto && message && !session.base) || dirty) ? (
      <button className="selected" onClick={open}>
        {review
          ? "Review cloud changes"
          : auto
            ? "Cloud sync pending"
            : "Local changes · Sync"}
      </button>
    ) : null;
  return (
    <section className="card memory sync-panel">
      <h2>
        <Cloud />
        Private cloud sync
      </h2>
      <p>
        {profile.name} · {summary(plan)}
      </p>
      {location.protocol !== "https:" ? (
        <p>
          Cloud sync requires the hosted HTTPS app. Local backup and restore are
          available here.
        </p>
      ) : profile.id === "demo" ? (
        <p>
          Switch to My workspace or a personal workspace to use cloud sync. Demo
          data stays local.
        </p>
      ) : (
        <>
          <p>
            One account key per workspace. Your browser encrypts tasks, goals,
            library notes, profile, settings, event history and PDF references
            before sending them to Aspira’s private Vercel Blob store. Original
            PDFs, chat, undo history and the account key stay off the server.
          </p>
          <small>
            Optional · 256 KB per copy. Keep a separate backup. The free service
            can pause. Anyone with your key can read, replace or delete the
            cloud copy. Lost keys cannot be recovered.
          </small>
          {!session ? (
            <div>
              {creating ? (
                <>
                  <h3>Save your private account key</h3>
                  <p>
                    Store this key in a password manager. It will disappear
                    after upload or when you leave this page.
                  </p>
                  <label>
                    New account key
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
                      onChange={(e) => setSaved(e.target.checked)}
                    />
                    I saved my key and want to upload this workspace.
                  </label>
                  <div className="event-actions">
                    <button
                      disabled={busy || saving || !saved}
                      className="primary"
                      onClick={connect}
                    >
                      Create and upload
                    </button>
                    <button disabled={busy} onClick={clearKey}>
                      Cancel
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="event-actions">
                    <button
                      className="selected"
                      disabled={busy || saving}
                      onClick={() => {
                        setCode(newKey());
                        setCreating(true);
                        setMessage("");
                      }}
                    >
                      Create cloud account
                    </button>
                  </div>
                  <h3>Already have a key?</h3>
                  <label>
                    Account key
                    <input
                      type="password"
                      autoComplete="off"
                      spellCheck={false}
                      maxLength={60}
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      placeholder="asp1_…"
                    />
                  </label>
                  <button
                    disabled={busy || saving || !code.trim()}
                    onClick={connect}
                    className="primary"
                  >
                    Sign in and compare
                  </button>
                  <p>
                    Signing in checks both copies before making changes.
                    Sessions end on reload or workspace switch.
                  </p>
                </>
              )}
            </div>
          ) : (
            <>
              <h3>Signed in for this tab</h3>
              <div className="event-actions">
                <button
                  className="primary"
                  disabled={busy || saving}
                  onClick={sync}
                >
                  {review ? "Check again" : "Sync now"}
                </button>
                <button disabled={busy} onClick={disconnect}>
                  Sign out
                </button>
              </div>
              {review ? (
                <div className="proposal">
                  <h3>Review both copies</h3>
                  <p>Cloud · {summary(review.plan)}</p>
                  <p>Local · {summary(plan)}</p>
                  <p>
                    Choosing a version saves the other one as a separate local
                    workspace. JSON downloads are unencrypted. Automatic sync is
                    paused.
                  </p>
                  <div className="event-actions">
                    <button
                      onClick={() =>
                        download("cloud", archive(profile, review.plan))
                      }
                    >
                      Download cloud JSON
                    </button>
                    <button
                      onClick={() => download("local", archive(profile, plan))}
                    >
                      Download local JSON
                    </button>
                    <button
                      disabled={busy || saving}
                      onClick={() => choose(true)}
                    >
                      Use cloud copy
                    </button>
                    <button
                      disabled={busy || saving}
                      onClick={() => choose(false)}
                    >
                      Use local copy
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <label className="fixed">
                    <input
                      type="checkbox"
                      disabled={busy || !session.base}
                      checked={auto}
                      onChange={(e) => setAuto(e.target.checked)}
                    />
                    Automatically upload edits and check for changes
                  </label>
                  <small>
                    While this tab is visible, upload after 15 seconds without
                    edits and check every five minutes. Incoming changes require
                    review. Sync now before leaving.{" "}
                    {dirty ? "Local changes pending." : ""}
                  </small>
                </>
              )}
              <details>
                <summary>Remove cloud account</summary>
                <p>
                  Delete the encrypted copy and invalidate access to it. All
                  local workspaces and downloads remain.
                </p>
                <button
                  disabled={busy || saving}
                  onClick={() => {
                    if (
                      confirm(
                        "Permanently delete this cloud copy? Local copies will remain.",
                      )
                    )
                      void run(async (signal) => {
                        await requestCloud(
                          session.account,
                          "delete",
                          signal,
                          session.version,
                        );
                        disconnect();
                        setMessage(
                          "Cloud account deleted. Local data retained.",
                        );
                      });
                  }}
                >
                  Delete cloud account
                </button>
              </details>
            </>
          )}
        </>
      )}
      <p role="status">{busy ? "Checking cloud storage…" : message}</p>
      <button onClick={backup}>Manage local backup</button>
    </section>
  );
}
