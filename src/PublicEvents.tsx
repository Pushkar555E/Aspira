import { useEffect, useRef, useState, useEffectEvent } from "react";
import {
  connected,
  draftPublic,
  loadPublic,
  updateWatches,
  type Bulletin,
} from "./organizer";
import { identity, interval, match, type Listing } from "./discovery";
import { reasons, type Learner } from "./learner";

type Props = {
  rows: Listing[];
  profile?: Learner;
  now: number;
  clock: () => number;
  rev: number;
  save: (rows: Listing[], notice: string) => Promise<boolean>;
  saving: boolean;
  city: string;
  search: string;
  free: boolean;
  interest: string;
};
export function PublicEvents({
  rows,
  profile,
  now,
  clock,
  rev,
  save,
  saving,
  city,
  search,
  free,
  interest,
}: Props) {
  const [data, setData] = useState<Bulletin>();
  const [status, setStatus] = useState("");
  const [auto, setAuto] = useState(false);
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  const revision = useRef(rev);
  useEffect(() => {
    revision.current = rev;
  }, [rev]);
  useEffect(() => () => request.current?.abort(), []);
  async function check() {
    if (saving || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setStatus("Checking public listings… This can take up to a minute.");
    let result: Bulletin | undefined;
    try {
      try {
        result = await loadPublic(clock, controller.signal);
      } catch {
        /* A failed request never means closed. */
      }
      if (controller.signal.aborted) return;
      if (revision.current !== rev) {
        setStatus("Workspace changed. Check again.");
        return;
      }
      setData(result);
      const next = updateWatches(rows, result, clock());
      const changed = next.filter((e, i) => e !== rows[i]);
      if (changed.length && !(await save(next, "Event checks recorded"))) {
        setStatus("Could not save checks. Try again.");
        return;
      }
      const failed = changed.filter((e) => e.failures).length;
      setStatus(
        result
          ? "Source checked " +
              new Date(result.checked).toLocaleString() +
              " · " +
              (changed.length - failed) +
              " watches updated" +
              (failed ? " · " + failed + " unverified, last status kept" : "") +
              (result.partial ? " · Partial results" : "")
          : "Could not verify the feed. Saved status retained. Try again later or check the organizer.",
      );
    } finally {
      request.current = null;
      setBusy(false);
    }
  }
  const tick = useEffectEvent(() => {
    if (!document.hidden && navigator.onLine) void check();
  });
  useEffect(() => {
    if (!auto) return;
    const id = setInterval(() => tick(), interval);
    return () => clearInterval(id);
  }, [auto]);
  if (location.protocol === "file:")
    return (
      <p>
        Live listings require the hosted app. Saved events and manual checks
        work offline.
      </p>
    );
  const list = (data?.events ?? [])
    .filter(
      (e) =>
        e.end > now &&
        e.title.toLowerCase().includes(search.trim().toLowerCase()) &&
        e.city.toLowerCase().includes(city.trim().toLowerCase()) &&
        (!free || e.facts.Fee !== "Paid"),
    )
    .map((e) => {
      const item = draftPublic(e, data!.checked, "preview");
      const why = item ? reasons(item, profile) : [];
      const preferred = item && match(item, city, free, interest).preferred;
      return { e, item, why, rank: why.length + Number(!!preferred) };
    })
    .sort((a, b) => b.rank - a.rank);
  return (
    <section className="card public-events">
      <div className="row">
        <h2>FOSS United · India</h2>
        {busy ? (
          <button
            onClick={() => {
              request.current?.abort();
              setStatus("Check cancelled.");
            }}
          >
            Cancel check
          </button>
        ) : (
          <button className="selected" onClick={check} disabled={saving}>
            Check live events
          </button>
        )}
      </div>
      <p>
        Check up to four chapter listings and refresh due watches. Only public
        data is requested. Your profile and filters stay here.
      </p>
      <label className="fixed">
        <input
          type="checkbox"
          checked={auto}
          onChange={(e) => setAuto(e.target.checked)}
        />{" "}
        Check every 30 minutes while Upcoming is visible
      </label>
      <small>
        Registration links indicate a signup option. Confirm seats, venue and
        perks with the organizer. Times shown in your local time zone.
      </small>
      <p role="status">{status}</p>
      {data && !list.length && (
        <p>No upcoming public listings match. Try resetting filters.</p>
      )}
      {list.map(({ e, item, why }) => {
        const saved = rows.find(
          (x) =>
            x.source === e.source &&
            (!item || !connected(x) || identity(x) === identity(item)),
        );
        const old = now - data!.checked > interval * 2;
        return (
          <div className="public-result" key={e.source}>
            <h3>
              <a
                href={e.source}
                rel="noopener noreferrer"
                target="_blank"
                referrerPolicy="no-referrer"
              >
                {e.title} ↗
              </a>
            </h3>
            <div>
              {e.city} chapter · {new Date(e.start).toLocaleString()} –{" "}
              {new Date(e.end).toLocaleString()}
            </div>
            <div className="event-facts">
              <strong>
                {e.state === "Open" ? "Registration link shown" : e.state}
              </strong>
              <span>
                {e.facts.Fee ??
                  (free
                    ? "Excluded from free matches · Fee needs review"
                    : "Fee needs review")}
              </span>
              <span>Swag · {e.facts.Merchandise ?? "Unknown"}</span>
              {(["Food", "Certificate", "Eligibility"] as const).map(
                (k) =>
                  e.facts[k] && (
                    <span key={k}>
                      {k} · {e.facts[k]}
                    </span>
                  ),
              )}
            </div>
            {why.length > 0 && <p>Profile match · {why.join(" · ")}</p>}
            {saved ? (
              <small>
                {connected(saved)
                  ? saved.watch
                    ? "Watching · see saved listing"
                    : "Watch paused"
                  : "Already tracked manually"}
              </small>
            ) : !item ? (
              <small>
                Spans multiple days. Check the organizer for individual
                sessions.
              </small>
            ) : old ? (
              <small>Check again for fresh details.</small>
            ) : (
              <button
                disabled={busy || saving}
                className="selected"
                onClick={async () => {
                  const at = clock();
                  if (at - data!.checked > interval * 2 || e.end <= at) {
                    setStatus("Check again for fresh details.");
                    return;
                  }
                  if (rows.some((x) => identity(x) === identity(item))) return;
                  await save(
                    [...rows, { ...item, id: "foss-" + crypto.randomUUID() }],
                    "Watching public event",
                  );
                }}
              >
                Watch this event
              </button>
            )}
          </div>
        );
      })}
    </section>
  );
}
