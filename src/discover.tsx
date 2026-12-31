import { BackgroundEvents } from "./BackgroundEvents";
import { PublicEvents } from "./PublicEvents";
import { personal, reasons, duringClass, words } from "./learner";
import { connected, feedFor, refresh } from "./organizer";
import { useState } from "react";
import {
  CalendarPlus,
  MapPin,
  ExternalLink,
  Bell,
  Compass,
  Plus,
} from "lucide-react";
import {
  sampleSteps,
  advance,
  canonical,
  createListing,
  current,
  eventBlock,
  evidence,
  examples,
  expired,
  fields,
  identity,
  interval,
  localInstant,
  match,
  notices,
  observe,
  stale,
  statuses,
  statusLabel,
  validDetails,
  values,
  type Listing,
  type Status,
  type Details,
} from "./discovery";
import { formatMinute } from "./semester";
import type { Plan, Task } from "./plan";
import { active, defaults } from "./preferences";

const when = (at: number) =>
  new Date(at).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
const localDate = (at: number) => {
  const d = new Date(at);
  return new Date(at - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
};
type Save = (rows: Listing[], notice: string) => Promise<boolean>;
type Props = {
  plan: Plan;
  now: number;
  save: Save;
  saving: boolean;
  clock: () => number;
};
const stateInfo = (e: Listing, now: number) =>
  expired(e, now)
    ? "Expired"
    : stale(e, now)
      ? "Stale"
      : e.failures
        ? "Check failed"
        : "Last recorded";
function Source({ event: e }: { event: Listing }) {
  if (e.sample) return <small>Fictional organizer · {e.edition}</small>;
  return (
    <a
      target="_blank"
      rel="noopener noreferrer"
      referrerPolicy="no-referrer"
      href={canonical(e.source)}
    >
      Organizer page · {new URL(e.source).hostname} <ExternalLink />
    </a>
  );
}
function RecordForm({
  rows,
  save,
  close,
  event: e,
  saving,
  clock,
}: {
  rows: Listing[];
  save: Save;
  close: () => void;
  event?: Listing;
  saving: boolean;
  clock: () => number;
}) {
  const [error, setError] = useState("");
  return (
    <form
      className="card event-editor"
      onSubmit={async (ev) => {
        ev.preventDefault();
        const data = new FormData(ev.currentTarget);
        const get = (k: string) => String(data.get(k) ?? "").trim();
        const minutes = (k: string) => {
          const [h, m] = get(k).split(":").map(Number);
          return h * 60 + m;
        };
        const at = clock();
        const d: Details = e ?? {
          title: get("title"),
          city: get("city"),
          source: get("source"),
          edition: get("edition"),
          date: get("date"),
          start: minutes("start"),
          end: minutes("end"),
          deadline: get("deadline") ? +new Date(get("deadline")) : undefined,
        };
        if (
          !validDetails(d) ||
          localInstant(d.date, d.end) <= at ||
          (d.deadline && d.deadline > localInstant(d.date, d.end))
        ) {
          setError(
            "Check the title, public HTTPS link, future same-day time range and registration deadline.",
          );
          return;
        }
        if (!e && rows.some((x) => identity(x) === identity(d))) {
          setError(
            "This organizer page and edition are already tracked. Record a check on the existing event.",
          );
          return;
        }
        const state = get("state") as Status;
        const facts = evidence(
          Object.fromEntries(fields.map((k) => [k, get(k)])),
          at,
        );
        const updated = e
          ? observe(e, state, at, facts)
          : createListing(d, crypto.randomUUID(), state, facts, at);
        if (
          await save(
            e
              ? rows.map((x) => (x.id === e.id ? updated : x))
              : [...rows, updated],
            e ? "Check recorded" : "Tracking event",
          )
        )
          close();
      }}
    >
      <div className="row">
        <h2>{e ? "Record a check · " + e.title : "Track an event"}</h2>
        <button type="button" onClick={close}>
          Cancel
        </button>
      </div>
      <p>
        {e
          ? "Confirm the current registration status and evidence from the organizer before saving."
          : "Use a public organizer page. No links are fetched automatically. Times use your device time zone."}
      </p>
      {e ? (
        <Source event={e} />
      ) : (
        <div className="event-fields">
          <label>
            Event title
            <input required name="title" maxLength={96} />
          </label>
          <label>
            City or online
            <input required name="city" maxLength={64} />
          </label>
          <label>
            Organizer URL
            <input
              required
              type="url"
              name="source"
              placeholder="https://…"
              maxLength={500}
            />
            <small>No private links, query strings or fragments.</small>
          </label>
          <label>
            Edition
            <input
              name="edition"
              required
              placeholder="Spring edition"
              maxLength={60}
            />
          </label>
          <label>
            Event date
            <input type="date" name="date" required />
          </label>
          <label>
            Start
            <input type="time" name="start" required />
          </label>
          <label>
            End
            <input type="time" name="end" required />
          </label>
          <label>
            Registration deadline
            <input type="datetime-local" name="deadline" />
          </label>
        </div>
      )}
      <div className="event-fields">
        <label>
          Registration
          <select name="state" defaultValue={e ? current(e) : "Unknown"}>
            {statuses.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        {fields.map((k) => (
          <label key={k}>
            {k}
            <select name={k} defaultValue={e?.evidence[k].value ?? "Unknown"}>
              {values[k].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <p>
        Choose Historical for benefits from earlier editions. Leave unconfirmed
        details unknown. Recording an open form does not register you.
      </p>
      {error && <p role="alert">{error}</p>}
      <button disabled={saving} className="primary">
        {e ? "Save check" : "Start tracking"}
      </button>
    </form>
  );
}
function History({ event: e }: { event: Listing }) {
  return (
    <details className="evidence">
      <summary>Evidence and check history</summary>
      <p>
        {e.sample
          ? "Simulated evidence"
          : connected(e)
            ? "Public organizer page · registration links do not guarantee seats"
            : "Manually recorded from the organizer page"}
        . Historical benefits are unconfirmed for this edition.
      </p>
      <Source event={e} />
      <dl>
        {fields.map((k) => {
          const f = e.evidence[k];
          return (
            <div key={k}>
              <dt>{k}</dt>
              <dd>
                {f.value}
                <small>
                  {f.value === "Historical"
                    ? "Earlier edition"
                    : f.value === "Unknown"
                      ? "Unconfirmed"
                      : e.sample
                        ? "Sample"
                        : connected(e)
                          ? "Organizer statement"
                          : "User reported"}{" "}
                  · {when(f.at)}
                </small>
              </dd>
            </div>
          );
        })}
      </dl>
      <strong>Registration history</strong>
      {e.history.map((h, i) => (
        <div className="change-line" key={i}>
          <span>
            {i === 0 && h.state === "Open"
              ? "Open when first checked"
              : h.state}
          </span>
          <small>{when(h.at)}</small>
        </div>
      ))}
      <small>
        Last attempt · {when(e.attempt)} · {e.failures} consecutive failures
      </small>
    </details>
  );
}

export function Discover({
  plan,
  now,
  clock,
  save,
  saving,
  add,
  schedule,
}: { add: () => void; schedule: (task: Task) => Promise<void> } & Props) {
  const rows = plan.settings?.listings ?? [];
  const profile = personal(plan.settings);
  const interest = active(plan.settings?.assistant ?? defaults).interest ?? "";
  const [checking, setChecking] = useState(false);
  const [city, setCity] = useState(profile?.city?.trim() ?? ""),
    [search, setSearch] = useState(""),
    [free, setFree] = useState(profile?.budget === 0);
  const [view, setView] = useState("Upcoming");
  const [edit, setEdit] = useState<{ id?: string; rev: number }>();
  const [preview, setPreview] = useState<{ id: string; rev: number }>();
  const visible = rows
    .filter((e) =>
      view === "Past"
        ? expired(e, now)
        : !expired(e, now) && (view !== "Watching" || e.watch),
    )
    .filter((e) => e.title.toLowerCase().includes(search.trim().toLowerCase()))
    .map((e) => {
      const matchInfo = match(e, city, free, interest);
      const why = reasons(e, profile);
      const avoid = words(profile?.avoid).some((k) =>
        e.title.toLowerCase().includes(k.toLowerCase()),
      );
      return {
        e,
        ...matchInfo,
        preferred: matchInfo.preferred && !avoid,
        why,
        avoid,
      };
    })
    .filter((x) => x.eligible || x.review)
    .sort(
      (a, b) =>
        Number(a.review) - Number(b.review) ||
        Number(a.avoid) - Number(b.avoid) ||
        b.why.length - a.why.length ||
        Number(b.preferred) - Number(a.preferred) ||
        localInstant(a.e.date, a.e.start) - localInstant(b.e.date, b.e.start),
    );
  const replace = (item: Listing, notice: string) =>
    save(
      rows.map((x) => (x.id === item.id ? item : x)),
      notice,
    );
  const samples = rows.some((x) => x.sample);
  const clear = () => {
    setCity("");
    setFree(false);
    setSearch("");
    setView("Upcoming");
  };
  const button = (id: string) => setEdit({ id, rev: plan.rev });
  if (edit)
    return edit.rev !== plan.rev ? (
      <div className="card">
        <p role="alert">
          The workspace changed. Reopen the event to check its latest details.
        </p>
        <button onClick={() => setEdit(undefined)}>Back to events</button>
      </div>
    ) : (
      <RecordForm
        rows={rows}
        event={rows.find((e) => e.id === edit.id)}
        save={save}
        close={() => setEdit(undefined)}
        saving={saving}
        clock={clock}
      />
    );
  return (
    <section className="discover">
      <div className="card event-controls">
        <div className="row">
          <h2>
            <Compass />
            Opportunity tracker
          </h2>
          <button className="primary" onClick={() => button("")}>
            <Plus />
            Track event
          </button>
        </div>
        <p>
          The public monitor checks events hourly. Your saved watches stay on
          this device. No automatic signups.
        </p>
        <div className="event-actions">
          <button
            className="selected"
            disabled={saving}
            onClick={async () => {
              if (samples) {
                if (
                  confirm(
                    "Remove sample listings and their notices? Your calendar stays unchanged.",
                  )
                )
                  await save(
                    rows.filter((x) => !x.sample),
                    "Samples removed",
                  );
              } else {
                const at = clock();
                const seed = examples(localDate(at).slice(0, 10), at).filter(
                  (x) => !rows.some((y) => identity(x) === identity(y)),
                );
                if (await save([...rows, ...seed], "Sample events loaded")) {
                  setSearch("");
                  setView("Upcoming");
                }
              }
            }}
          >
            {samples ? "Remove samples" : "Try sample events"}
          </button>
          <button onClick={add}>Add an event</button>
        </div>
      </div>
      <div className="event-filters">
        <input
          type="search"
          aria-label="Search events"
          placeholder="Search events"
          value={search}
          onChange={(ev) => setSearch(ev.target.value)}
        />
        <input
          aria-label="Filter by city"
          placeholder="City or online"
          value={city}
          onChange={(ev) => setCity(ev.target.value)}
        />
        <select
          aria-label="Event view"
          value={view}
          onChange={(ev) => setView(ev.target.value)}
        >
          {["Upcoming", "Watching", "Past"].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <label className="fixed">
          <input
            type="checkbox"
            checked={free}
            onChange={(ev) => setFree(ev.target.checked)}
          />
          Free only
        </label>
        <button onClick={clear}>Reset</button>
      </div>
      <div className="row">
        <strong>
          {visible.filter((x) => x.eligible).length} matches ·{" "}
          {visible.filter((x) => x.review).length} need fee review
        </strong>
        {interest && <small>Prioritizing “{interest}” from Memory</small>}
      </div>
      {profile && (
        <p className="profile-note">
          Profile · {profile.city ? "Default city " + profile.city + " · " : ""}
          {profile.budget === 0
            ? "Free by default · "
            : profile.budget !== undefined
              ? "Budget ₹" + profile.budget + " · Check exact fees manually · "
              : ""}
          Title and current benefit matches rank first. Reset clears filters for
          this visit.
        </p>
      )}
      {view === "Upcoming" && location.protocol !== "file:" && (
        <BackgroundEvents
          rows={rows}
          clock={clock}
          city={city}
          search={search}
          free={free}
          interest={interest}
          save={save}
          saving={saving}
          quiet={plan.settings?.alerts?.quiet}
        />
      )}
      {view === "Upcoming" && (
        <PublicEvents
          rev={plan.rev}
          rows={rows}
          profile={profile}
          now={now}
          clock={clock}
          save={save}
          saving={saving}
          city={city}
          free={free}
          search={search}
          interest={interest}
        />
      )}
      {!visible.length && (
        <div className="card empty">
          <h2>
            {rows.length
              ? "No events match these filters"
              : "No saved events yet"}
          </h2>
          <p>
            {rows.length
              ? "Try another view or reset the filters."
              : "Watch a public result, track a page manually or try sample events."}
          </p>
        </div>
      )}
      {visible.map(({ e, review, preferred, why, avoid }) => {
        const past = expired(e, now),
          block = eventBlock(e);
        const feed = feedFor(e);
        const nextCheck = Math.max(e.attempt + interval, e.retry ?? 0);
        const added = plan.tasks.some((t) => t.id === block.id);
        const clashes = plan.tasks.filter(
          (t) =>
            !t.done &&
            t.date === block.date &&
            t.start < block.end &&
            block.start < t.end,
        );
        const fee = e.evidence.Fee.value;
        const check = async () => {
          const next = advance(e, clock());
          await replace(
            next,
            next.failures
              ? "Simulated timeout · status unchanged"
              : next.history.length === e.history.length
                ? "Checked · status unchanged"
                : "Registration is now " + current(next),
          );
        };
        return (
          <article key={e.id} className="card listing" aria-label={e.title}>
            <div className="event-heading">
              <div className="date-tile">
                <span>
                  {new Date(e.date + "T12:00").toLocaleDateString("en", {
                    month: "short",
                  })}
                </span>
                <b>{Number(e.date.slice(-2))}</b>
              </div>
              <div>
                <small>
                  {e.sample
                    ? "SAMPLE · SIMULATED"
                    : connected(e)
                      ? "PUBLIC"
                      : "MANUAL"}{" "}
                  · {e.edition}
                </small>
                <h2>{e.title}</h2>
                <small>
                  <MapPin /> {e.city} · {e.date} · {formatMinute(e.start)}–
                  {formatMinute(e.end)}
                </small>
              </div>
              <span className="status-chip">{statusLabel(e, now)}</span>
            </div>
            <div className="event-facts">
              <strong>{fee === "Unknown" ? "Fee needs review" : fee}</strong>
              <span>Eligibility · {e.evidence.Eligibility.value}</span>
              {preferred && <small>Title matches “{interest}”</small>}
              {why.length > 0 && (
                <small>Profile match · {why.join(" · ")}</small>
              )}
              {avoid && <small>Lower priority · Topic to avoid</small>}
              {plan.settings && duringClass(plan.settings, e) && (
                <strong>Overlaps college hours</strong>
              )}
              {review && <strong>Excluded from free matches</strong>}
            </div>
            <Source event={e} />
            <p>
              {stateInfo(e, now)} · Last success {when(e.lastOK)}
              {!past && " · Suggested next check " + when(nextCheck)}
            </p>
            {e.failures > 0 && (
              <p role="alert">Check failed. Showing the last known status.</p>
            )}
            {e.deadline && (
              <p>
                Registration deadline · {when(e.deadline)}
                {e.deadline <= now ? " · Passed" : ""}
              </p>
            )}
            <History event={e} />
            {feed && !past && (
              <div>
                <small>Approved public feed · {feed.endpoint}</small>
                {e.suspended ? (
                  <p>Access restricted. Check manually.</p>
                ) : (
                  <button
                    disabled={saving || checking || now < nextCheck}
                    onClick={async () => {
                      setChecking(true);
                      try {
                        const result = await refresh(e, clock);
                        await replace(
                          result,
                          result.failures
                            ? "Check failed · last status retained"
                            : "Feed checked",
                        );
                      } finally {
                        setChecking(false);
                      }
                    }}
                  >
                    Refresh public feed
                  </button>
                )}
              </div>
            )}
            {!past && (
              <div className="event-actions">
                {connected(e) ? (
                  <small>Refresh in Upcoming → Check live events.</small>
                ) : (
                  <button
                    className="selected"
                    disabled={saving}
                    onClick={() => (e.sample ? check() : button(e.id))}
                  >
                    {e.sample ? "Run sample check" : "Record check"}
                  </button>
                )}
                {!e.sample && !connected(e) && (
                  <button
                    disabled={saving}
                    onClick={() =>
                      replace(
                        observe(e, "Timeout", clock()),
                        "Source unavailable · status retained",
                      )
                    }
                  >
                    Check failed
                  </button>
                )}
                <button
                  disabled={saving}
                  onClick={() =>
                    replace(
                      { ...e, watch: !e.watch },
                      e.watch ? "Watch paused" : "Watching openings",
                    )
                  }
                >
                  {e.watch ? "Pause watch" : "Watch openings"}
                </button>
                {e.deadline && e.deadline > now && current(e) !== "Closed" && (
                  <button
                    disabled={saving}
                    onClick={() =>
                      replace(
                        { ...e, reminder: !e.reminder },
                        "Deadline reminder updated",
                      )
                    }
                  >
                    <Bell />
                    {e.reminder
                      ? "Remove deadline reminder"
                      : "Remind 1 day before"}
                  </button>
                )}
                <button
                  disabled={saving || added}
                  onClick={() => setPreview({ id: e.id, rev: plan.rev })}
                >
                  <CalendarPlus />
                  {added ? "In calendar" : "Preview calendar"}
                </button>
              </div>
            )}
            {preview?.id === e.id && !past && (
              <div className="proposal">
                <strong>Fixed calendar block · {describeBlock(block)}</strong>
                <p>
                  {clashes.length
                    ? "Overlaps with " +
                      clashes.map((t) => t.title).join(", ") +
                      ". Review the conflict in Calendar."
                    : "No open tasks overlap."}{" "}
                  No registration or attendance is confirmed.
                </p>
                {preview.rev !== plan.rev && (
                  <p role="alert">The schedule changed. Reopen the preview.</p>
                )}
                <div className="row">
                  <button onClick={() => setPreview(undefined)}>Cancel</button>
                  <button
                    className="primary"
                    disabled={saving || added || preview.rev !== plan.rev}
                    onClick={() => {
                      if (!expired(e, clock())) schedule(block);
                      setPreview(undefined);
                    }}
                  >
                    Add fixed block
                  </button>
                </div>
              </div>
            )}
            <div className="row">
              <small>
                {e.sample && !past
                  ? "Next simulated result · " +
                    sampleSteps[e.step % sampleSteps.length]
                  : e.watch && !past
                    ? "Watching registration openings in Inbox"
                    : ""}
              </small>
              <button
                disabled={saving}
                onClick={() => {
                  if (
                    confirm(
                      "Remove this listing and its notices? Calendar tasks stay unchanged.",
                    )
                  )
                    save(
                      rows.filter((x) => x.id !== e.id),
                      "Listing removed",
                    );
                }}
              >
                Remove listing
              </button>
            </div>
          </article>
        );
      })}
    </section>
  );
}
function describeBlock(t: Task) {
  return t.date + " · " + formatMinute(t.start) + "–" + formatMinute(t.end);
}
export function EventInbox({
  rows,
  now,
  save,
  saving,
}: {
  rows: Listing[];
  now: number;
  save: Save;
  saving: boolean;
}) {
  const list = notices(rows, now);
  if (!list.length) return null;
  return (
    <section className="card event-inbox">
      <h2>Registration updates</h2>
      {list.map(({ event: e, index, at, read }) => {
        const h = e.history[index];
        return (
          <div className="inbox-listing" key={e.id + "-" + index}>
            <strong>
              {e.sample ? "Sample · " : ""}
              {e.title}
            </strong>
            <p>
              {h
                ? "Registration opened · " + when(at)
                : "Deadline reminder · " +
                  (at <= now ? "Due now" : when(at))}{" "}
              · Current status {statusLabel(e, now)}
            </p>
            <small>
              {describeBlock(eventBlock(e))} · Fee{" "}
              {h?.fee ?? e.evidence.Fee.value} · Eligibility{" "}
              {h?.eligibility ?? e.evidence.Eligibility.value}
            </small>
            <p>
              Last successful check · {when(e.lastOK)}
              {stale(e, now) ? " · Stale" : ""}
            </p>
            <Source event={e} />
            {!read && (
              <button
                disabled={saving}
                onClick={() =>
                  save(
                    rows.map((x) =>
                      x.id !== e.id
                        ? x
                        : h
                          ? {
                              ...e,
                              history: e.history.map((v, i) =>
                                i === index ? { ...v, read: true } : v,
                              ),
                            }
                          : { ...e, reminder: false },
                    ),
                    "Inbox updated",
                  )
                }
              >
                {h ? "Mark read" : "Dismiss reminder"}
              </button>
            )}
          </div>
        );
      })}
    </section>
  );
}
