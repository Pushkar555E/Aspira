import { useState, useRef, useEffect, useEffectEvent } from "react";
import { availableAt, defaultAlerts, type Quiet } from "./alerts";
import {
  includesText,
  readReport,
  matchingChanges,
  localListing,
  type Report,
} from "./bulletin";
import { interval, type Listing } from "./discovery";

const time = (n: number) =>
  n ? new Date(n).toLocaleString() : "No successful check";
type Props = {
  rows: Listing[];
  city: string;
  search: string;
  interest: string;
  free: boolean;
  quiet?: Quiet;
  clock: () => number;
  saving: boolean;
  save: (rows: Listing[], notice: string) => Promise<boolean>;
};
export function BackgroundEvents({
  rows,
  city,
  search,
  free,
  interest,
  quiet = defaultAlerts.quiet,
  clock,
  saving,
  save,
}: Props) {
  const [report, setReport] = useState<Report>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [alerts, setAlerts] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [online, setOnline] = useState(false);
  const [copied, setCopied] = useState(false);
  const current = useRef<AbortController | null>(null);
  const since = useRef(0);
  const alive = useRef(true);
  const feed = new URL("/api/v1/updates?format=rss", location.origin).href;
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      current.current?.abort();
    };
  }, []);
  const notify = useEffectEvent(async (d: Report) => {
    const now = clock();
    if (!alerts || now - d.at > 6 * interval || availableAt(quiet, now) > now)
      return;
    const hits = matchingChanges(d, city, search, now).filter(
      (e) => e.at > since.current,
    );
    if (!hits.length) return;
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (!reg || Notification.permission !== "granted") throw Error();
      if (!alive.current || !since.current) return;
      await reg.showNotification("Aspira · Event update", {
        body: "New public event activity. Open Discover to review eligibility and fees.",
        tag: "aspira-public",
      });
      since.current = d.at;
    } catch {
      setAlerts(false);
      setMessage(
        "Browser notification unavailable. Check the report or use RSS.",
      );
    }
  });
  async function load() {
    if (current.current) return;
    const c = new AbortController();
    current.current = c;
    setBusy(true);
    setMessage("");
    try {
      const data = await readReport(c.signal, clock);
      if (c.signal.aborted) return;
      setReport(data);
      await notify(data);
    } catch {
      if (!c.signal.aborted)
        setMessage(
          "Report unavailable. Check your connection. Existing listings are unchanged.",
        );
    } finally {
      current.current = null;
      setBusy(false);
    }
  }
  const poll = useEffectEvent(() => {
    if (!document.hidden && navigator.onLine) void load();
  });
  useEffect(() => {
    if (!alerts) return;
    const timer = setInterval(() => poll(), interval);
    return () => clearInterval(timer);
  }, [alerts]);
  async function toggle() {
    if (alerts) {
      since.current = 0;
      setAlerts(false);
      return;
    }
    try {
      if (
        !("Notification" in window) ||
        !("serviceWorker" in navigator) ||
        (await Notification.requestPermission()) !== "granted"
      )
        throw Error();
      if (!alive.current) return;
      since.current = clock();
      setAlerts(true);
      setMessage("");
      void load();
    } catch {
      setMessage(
        "Notifications unavailable or blocked. You can still subscribe via RSS.",
      );
    }
  }
  const now = clock();
  const changes = report ? matchingChanges(report, city, search, now) : [];
  const events = (report?.events ?? [])
    .filter(
      (e) =>
        e.end > now &&
        includesText(e.city, city) &&
        includesText(e.title, search) &&
        (!online || includesText(e.city, "Online")),
    )
    .sort(
      (a, b) =>
        Number(includesText(b.title, interest)) -
          Number(includesText(a.title, interest)) || a.start - b.start,
    );
  return (
    <section className="card public-events monitor">
      <div className="row">
        <h2>Scheduled event report</h2>
        <button className="selected" disabled={busy} onClick={load}>
          {busy
            ? "Checking report…"
            : report
              ? "Refresh report"
              : "Load report"}
        </button>
      </div>
      <p>
        Public changes from FOSS United and{" "}
        <a
          href="https://hackathons.hackclub.com/"
          target="_blank"
          rel="noreferrer"
        >
          Hack Club Hackathons
        </a>
        . Checks are scheduled hourly, even with Aspira closed. Runs can be
        delayed by several hours.
      </p>
      <details>
        <summary>Get automatic alerts</summary>
        <p>
          For closed-app alerts, add this public feed to an RSS reader and
          enable its notifications. It covers all cities, new listings,
          registration links appearing and events starting within 24 hours. No
          personal watch list is shared.
        </p>
        <a href={feed} target="_blank" rel="noreferrer">
          {feed}
        </a>
        <div className="event-actions">
          <button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(feed);
                setCopied(true);
              } catch {
                setMessage("Select and copy the feed link above.");
              }
            }}
          >
            {copied ? "Link copied" : "Copy RSS link"}
          </button>
        </div>
        <p>
          Browser alerts check for new public changes every 30 minutes while
          Upcoming stays visible. They use your search, city and quiet hours.
          Fees are unverified. Leaving Upcoming stops these alerts.
        </p>
        <button onClick={toggle} aria-pressed={alerts}>
          {alerts ? "Stop browser alerts" : "Enable browser alerts"}
        </button>
      </details>
      <div role="status">{message}</div>
      {report && (
        <>
          <p>
            Last run · {time(report.at)}
            {now - report.at > 6 * interval
              ? " · Stale report. Verify organizer pages directly."
              : ""}
          </p>
          <small>
            FOSS United · {report.sources.foss.ok ? "Checked" : "Unavailable"} ·{" "}
            {time(report.sources.foss.checked)}
            <br />
            Hack Club · {report.sources.hack.ok
              ? "Checked"
              : "Unavailable"} · {time(report.sources.hack.checked)}
          </small>
          <h3>Recent changes ({changes.length})</h3>
          {!changes.length && (
            <p>No upcoming changes match your search and city.</p>
          )}
          {changes.map((c, i) => (
            <div className="public-result" key={i}>
              <strong>{c.kind}</strong> ·{" "}
              <a href={c.source} target="_blank" rel="noreferrer">
                {c.title}
              </a>
              <br />
              <small>
                {c.city} · Checked {time(c.at)}
              </small>
            </div>
          ))}
          <h3>Hack Club Hackathons ({events.length})</h3>
          <label className="fixed">
            <input
              type="checkbox"
              checked={online}
              onChange={(e) => setOnline(e.target.checked)}
            />{" "}
            Online or hybrid only
          </label>
          <p>
            {free ? "Excluded from free matches. " : ""}Check eligibility,
            registration, fees and swag on each organizer’s site. Dates use your
            device time zone.
          </p>
          {!events.length && <p>Try resetting the city and search filters.</p>}
          {events.slice(0, expanded ? 60 : 3).map((e) => {
            const item = localListing(e, report.sources.hack.checked);
            return (
              <div
                className="public-result hack-event"
                key={e.source + e.start}
              >
                <h3>
                  <a href={e.source} target="_blank" rel="noreferrer">
                    {e.title} ↗
                  </a>
                </h3>
                <p>
                  {e.city} · {time(e.start)} – {time(e.end)}
                </p>
                {rows.some((x) => x.source === e.source) ? (
                  <small>Already tracked</small>
                ) : item &&
                  report.sources.hack.ok &&
                  now - report.sources.hack.checked < 6 * interval ? (
                  <button
                    disabled={saving}
                    onClick={() => {
                      if (clock() < e.end)
                        void save(
                          [...rows, item],
                          "Saved for manual registration checks",
                        );
                    }}
                  >
                    Save for manual checks
                  </button>
                ) : (
                  <small>
                    {!item
                      ? "Multi-day event · See organizer for sessions."
                      : "Refresh the source before saving."}
                  </small>
                )}
              </div>
            );
          })}
          {events.length > 3 && (
            <button onClick={() => setExpanded(!expanded)}>
              {expanded ? "Show fewer" : "Show all hackathons"}
            </button>
          )}
        </>
      )}
    </section>
  );
}
