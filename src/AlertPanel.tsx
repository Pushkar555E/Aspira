import { useState } from "react";
import { BellRing, Moon } from "lucide-react";
import {
  availableAt,
  canAttempt,
  lifetime,
  pilotText,
  receipt,
  validQuiet,
  type Alerts,
  type Result,
  type Quiet,
} from "./alerts";
import {
  current,
  localInstant,
  notices,
  stale,
  type Listing,
} from "./discovery";
import { download } from "./workspaces";

const when = (at: number) =>
  new Date(at).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const outcome = {
  sent: "Simulated delivery successful",
  failed: "Simulated failure · service unavailable",
  uncertain:
    "Simulated timeout · delivery uncertain. Check the destination before starting another test.",
  blocked: "Simulated access denied",
};
export function AlertPanel({
  alerts,
  now,
  saving,
  save,
  count,
  rows,
  space,
  clock,
}: {
  alerts: Alerts;
  now: number;
  saving: boolean;
  save: (a: Alerts) => Promise<boolean>;
  count: number;
  rows: Listing[];
  space: string;
  clock: () => number;
}) {
  const { quiet: q, test } = alerts;
  const [error, setError] = useState("");
  const release = availableAt(q, now),
    paused = release > now;
  const retry = availableAt(q, Math.max(now, test?.retryAt ?? 0));
  const simulate = (result: Result) => {
    const at = clock();
    if (canAttempt(test, q, at))
      void save({ ...alerts, test: receipt(result, at, test) });
  };
  const eligible = notices(rows, now).filter(
    ({ event: e, index, read }) =>
      !e.sample &&
      !read &&
      index >= 0 &&
      index === e.history.length - 1 &&
      e.watch &&
      current(e) === "Open" &&
      !stale(e, now) &&
      (!e.deadline || e.deadline > now),
  );
  async function ticket(e: Listing, index: number) {
    try {
      const data = new TextEncoder().encode(
        JSON.stringify([space, e.id, index, e.history[index].at]),
      );
      const id = Array.from(
        new Uint8Array(await crypto.subtle.digest("SHA-256", data)),
        (b) => b.toString(16).padStart(2, "0"),
      ).join("");
      const issued = clock(),
        expires = Math.min(
          issued + lifetime,
          e.deadline ?? Infinity,
          localInstant(e.date, e.end),
        );
      if (
        availableAt(q, issued) > issued ||
        expires <= issued ||
        stale(e, issued)
      ) {
        setError("Check quiet hours and the latest registration status.");
        return;
      }
      download("alert-" + id.slice(0, 8), {
        id,
        issued,
        expires,
        quiet: q,
        zone: zone(),
      });
    } catch {
      setError(
        "Could not prepare the alert file. Check your browser settings.",
      );
    }
  }
  return (
    <section className="card memory alert-panel">
      <h2>
        <Moon />
        Quiet hours
      </h2>
      <p role="status">
        {paused
          ? "Bell paused until " + when(release) + " · " + count + " due"
          : q.enabled
            ? "Bell active · Quiet from " + q.start + " to " + q.end
            : "Bell active · Quiet hours off"}{" "}
        · {zone()}
      </p>
      <form
        key={JSON.stringify(q)}
        onSubmit={(ev) => {
          ev.preventDefault();
          const data = new FormData(ev.currentTarget);
          const quiet: Quiet = {
            enabled: data.has("enabled"),
            start: String(data.get("start")),
            end: String(data.get("end")),
          };
          if (!validQuiet(quiet)) {
            setError("Choose different start and end times.");
            return;
          }
          setError("");
          void save({ ...alerts, quiet });
        }}
      >
        <label className="fixed">
          <input type="checkbox" name="enabled" defaultChecked={q.enabled} />
          Pause the bell during quiet hours
        </label>
        <div className="event-fields">
          <label>
            Quiet from
            <input name="start" required type="time" defaultValue={q.start} />
          </label>
          <label>
            Resume at
            <input name="end" required type="time" defaultValue={q.end} />
          </label>
        </div>
        <button disabled={saving} className="primary">
          Save quiet hours
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      <p>
        Inbox stays available. The bell resumes for outstanding reminders when
        Aspira is open. Times follow this device.
      </p>
      <details>
        <summary>
          <BellRing /> <span>Test delivery</span>
          {test && test.result !== "sent" && (
            <small>
              {" "}
              ·{" "}
              {test.result === "failed"
                ? "Failed · review retry"
                : "Check delivery status"}
            </small>
          )}
        </summary>
        <p>
          Simulation only. No message leaves this browser. Tests wait for quiet
          hours to end.
        </p>
        {test && (
          <p role="status">
            {outcome[test.result]} · Attempt {test.attempts} · {when(test.at)}
            {test.result === "failed" &&
              (retry > now
                ? " · Retry after " + when(retry)
                : " · Ready to retry")}
          </p>
        )}
        <div className="event-actions">
          {(!test || test.result === "failed") && (
            <>
              <button
                disabled={saving || !canAttempt(test, q, now)}
                onClick={() => simulate("sent")}
              >
                {test ? "Retry delivery" : "Run successful test"}
              </button>
              <button
                disabled={saving || !canAttempt(test, q, now)}
                onClick={() => simulate("failed")}
              >
                Simulate failure
              </button>
              <button
                disabled={saving || !canAttempt(test, q, now)}
                onClick={() => simulate("uncertain")}
              >
                Simulate timeout
              </button>
            </>
          )}
          {test && (
            <button disabled={saving} onClick={() => save({ quiet: q })}>
              Clear test
            </button>
          )}
        </div>
      </details>
      <details>
        <summary>Private Telegram pilot · Off in browser</summary>
        <p>
          Only a separately configured owner tool can send to your private
          Telegram chat. Its entire message is “{pilotText}”
        </p>
        <p>
          Download a single alert file for that tool. It contains a hashed
          update ID, timing, time zone and quiet hours. It expires within 15
          minutes. Downloading sends nothing.
        </p>
        {!eligible.length ? (
          <small>
            Requires an unread, watched opening confirmed in the last hour.
            Samples are excluded.
          </small>
        ) : (
          eligible.map(({ event: e, index }) => (
            <button
              key={e.id}
              disabled={saving || paused}
              onClick={() => ticket(e, index)}
            >
              Download alert · {e.title}
            </button>
          ))
        )}
      </details>
    </section>
  );
}
