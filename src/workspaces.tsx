import { useEffect, useState } from "react";
import {
  archive,
  validPlan,
  addProfile,
  defaults,
  initialise,
  loadPlan,
  openDatabase,
  parseBackup,
  writePlan,
  type Profile,
} from "./storage";
import type { Plan, Task } from "./plan";

export function download(id: string, value: unknown) {
  const url = URL.createObjectURL(
    new Blob(
      [typeof value === "string" ? value : JSON.stringify(value, null, 2)],
      { type: "application/json" },
    ),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "Aspira-" + id + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
export type Session = {
  db: IDBDatabase;
  profile: Profile;
  profiles: Profile[];
  initial: Plan;
  preserve: (p: Plan) => Promise<string>;
  switchTo: (id: string) => Promise<void>;
};
type State = Omit<Session, "initial" | "switchTo" | "preserve"> &
  Awaited<ReturnType<typeof loadPlan>>;
export function Workspaces({
  demo,
  selected,
  children,
}: {
  demo: Task[];
  selected: string;
  children: (session: Session) => React.ReactNode;
}) {
  const [state, setState] = useState<State>();
  const [failure, setFailure] = useState(false);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    async function start() {
      const db = await openDatabase();
      const profiles = await initialise(db, demo);
      const profile = profiles.find((p) => p.id === selected) ?? defaults[0];
      setState({ db, profiles, profile, ...(await loadPlan(db, profile.id)) });
      setBusy(false);
    }
    start().catch(() => setFailure(true));
  }, []);
  if (failure)
    return (
      <section className="card recovery" role="alert">
        <h1>Storage unavailable</h1>
        <p>
          Close other Aspira tabs, check browser storage permissions and free
          space, then retry. Do not clear browser data. Older local copies may
          be out of date.
        </p>
        {defaults.map((p) => (
          <button
            key={p.id}
            onClick={() => {
              try {
                const raw = localStorage.getItem("aspira.v1." + p.id);
                if (raw !== null) {
                  let data: unknown;
                  try {
                    data = JSON.parse(raw);
                  } catch {}
                  download(
                    p.id + "-legacy",
                    validPlan(data) ? archive(p, data) : raw,
                  );
                  return;
                }
              } catch {}
              setError("No accessible legacy copy for " + p.name);
            }}
          >
            Save older copy · {p.name}
          </button>
        ))}
        <p>{error}</p>
        <button className="primary" onClick={() => location.reload()}>
          Retry
        </button>
      </section>
    );
  if (!state) return <p role="status">Opening your local workspaces…</p>;
  const { profile, profiles, db, plan, raw } = state;
  async function preserve(p: Plan) {
    const id = "profile-" + crypto.randomUUID();
    const name =
      "Sync copy " +
      new Date().toISOString().slice(0, 16).replace("T", " ") +
      " " +
      id.slice(8, 14);
    const added = { id, name };
    await addProfile(db, added, p);
    setState((old) =>
      old ? { ...old, profiles: [...old.profiles, added] } : old,
    );
    return name;
  }
  async function switchTo(id: string) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      let profile = profiles.find((p) => p.id === id);
      if (id === "new") {
        const name = prompt("New workspace name (up to 40 characters)")?.trim();
        if (!name) return;
        if (
          name.length > 40 ||
          profiles.some((p) => p.name.toLowerCase() === name.toLowerCase())
        ) {
          setError("Use a unique workspace name up to 40 characters.");
          return;
        }
        profile = { id: "profile-" + crypto.randomUUID(), name };
        await addProfile(db, profile, { rev: 0, tasks: [] });
      }
      if (!profile) return;
      const list = await initialise(db, demo);
      const loaded = await loadPlan(db, profile.id);
      try {
        localStorage.setItem("aspira.v1.v3.selected", profile.id);
      } catch {}
      setState({ db, profiles: list, profile, ...loaded });
      location.hash = "today";
    } catch {
      setError("Could not open that workspace. Check storage and reload.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      {error && <p role="alert">{error}</p>}
      {plan ? (
        <div key={profile.id} inert={busy}>
          {children({
            db,
            profile,
            profiles,
            initial: plan,
            switchTo,
            preserve,
          })}
        </div>
      ) : (
        <section className="card recovery">
          <h1>Recover workspace</h1>
          <p role="alert">
            {profile.name} could not be validated. The original data is
            preserved. Download a private copy before restoring a matching
            Aspira backup.
          </p>
          {raw !== undefined && (
            <button onClick={() => download(profile.id + "-recovery", raw)}>
              Download original
            </button>
          )}
          <label>
            Restore from JSON
            <input
              type="file"
              accept=".json"
              disabled={busy}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                setBusy(true);
                try {
                  const backup = await readBackup(file);
                  if (backup.profile.id !== profile.id) throw Error();
                  if (
                    !confirm(
                      "Recover " +
                        profile.name +
                        " from " +
                        backup.plan.tasks.length +
                        " tasks?",
                    )
                  )
                    return;
                  await writePlan(db, profile.id, null, backup.plan);
                  location.reload();
                } catch {
                  setError(
                    "Recovery failed. Check the backup, workspace and available storage.",
                  );
                } finally {
                  setBusy(false);
                }
              }}
            />
          </label>
          {profiles
            .filter((p) => p.id !== profile.id)
            .map((p) => (
              <button key={p.id} disabled={busy} onClick={() => switchTo(p.id)}>
                Open {p.name}
              </button>
            ))}
        </section>
      )}
    </>
  );
}

export async function readBackup(file: File) {
  if (file.size > 50_000_000) throw Error();
  return parseBackup(await file.text());
}
