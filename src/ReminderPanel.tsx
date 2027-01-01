import { useEffect, useRef, useState } from "react";
import { dueReminders } from "./reminders";
import type { Quiet } from "./alerts";
import type { Task } from "./plan";
import type { Listing } from "./discovery";
import common from "../notify/monitor.gs?raw";
import email from "../notify/email.gs?raw";
import telegram from "../notify/telegram.gs?raw";

export function useReminders(
  tasks: Task[],
  rows: Listing[],
  quiet: Quiet,
  now: number,
) {
  const [since, setSince] = useState(0);
  const [note, setNote] = useState("");
  const sent = useRef(new Set<string>());
  const generation = useRef(0);
  useEffect(
    () => () => {
      generation.current++;
    },
    [],
  );
  async function toggle() {
    const ticket = ++generation.current;
    if (since) {
      setSince(0);
      setNote("Browser reminders stopped.");
      return;
    }
    try {
      if (
        !("Notification" in window) ||
        !("serviceWorker" in navigator) ||
        (await Notification.requestPermission()) !== "granted" ||
        !(await navigator.serviceWorker.getRegistration())
      )
        throw Error();
      if (ticket !== generation.current) return;
      setSince(Date.now());
      setNote("Watching for new reminders in this workspace.");
    } catch {
      setNote(
        "Browser reminders unavailable or blocked. Inbox reminders still work.",
      );
    }
  }
  useEffect(() => {
    if (!since) return;
    const due = dueReminders(tasks, rows, now, since, quiet).filter(
      (d) => !sent.current.has(d.key),
    );
    if (!due.length) return;
    const ticket = generation.current;
    due.forEach((d) => sent.current.add(d.key));
    async function show() {
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        if (ticket !== generation.current) return;
        if (!reg || Notification.permission !== "granted") throw Error();
        await reg.showNotification("Aspira · Inbox", {
          tag: "aspira-inbox",
          body:
            due.length === 1
              ? "Open Aspira to review this update · " + due[0].kind + "."
              : due.length + " reminders need your attention.",
        });
        if (ticket === generation.current)
          setNote(
            "Notification requested at " + new Date(now).toLocaleTimeString(),
          );
      } catch {
        if (ticket === generation.current) {
          setSince(0);
          setNote(
            "Notification failed. Check the Inbox and permission before restarting.",
          );
        }
      }
    }
    void show();
  }, [since, tasks, rows, quiet, now]);
  return { on: !!since, toggle, note };
}

export function ReminderPanel({
  session,
  quiet,
  discover,
}: {
  session: ReturnType<typeof useReminders>;
  quiet: Quiet;
  discover: boolean;
}) {
  const [channel, setChannel] = useState("Email");
  const [city, setCity] = useState("");
  const [words, setWords] = useState("");
  const kinds = [
    "Registration link appeared",
    "New listing",
    "Starts within 24 hours",
  ];
  const [types, setTypes] = useState([kinds[0]]);
  const [downloaded, setDownloaded] = useState(false);
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  function getScript() {
    const config = {
      city: city.trim().toLowerCase(),
      words: words
        .split(",")
        .map((w) => w.toLowerCase().trim())
        .filter(Boolean),
      types,
      zone,
      quiet,
    };
    const src =
      "const config = " +
      JSON.stringify(config) +
      ";\n" +
      common +
      "\n" +
      (channel === "Email" ? email : telegram);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([src], { type: "text/plain;charset=utf-8" }),
    );
    a.download = "Aspira-" + channel + ".gs";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    setDownloaded(true);
  }
  return (
    <section className="card memory alert-panel delivery">
      <h2>Personal reminders</h2>
      <p>
        Get a browser alert for new task reminders, unfinished study sessions at
        their end, and registration updates or deadlines recorded in this
        workspace. Quiet hours apply. Titles stay private.
      </p>
      <button className="selected" onClick={session.toggle}>
        {session.on ? "Stop personal reminders" : "Enable personal reminders"}
      </button>
      <p role="status">{session.note}</p>
      <small>
        Keep one Aspira tab open. Reloading or switching workspace stops these
        alerts. Sleeping tabs may run late. For reminders after closing Aspira,
        choose Include reminder alarms in Calendar.
      </small>
      {discover && (
        <details onChange={() => setDownloaded(false)}>
          <summary>Telegram or email when Aspira is closed</summary>
          <p>
            Create a private Google Apps Script to check public event changes
            hourly. This runs in your Google account. It cannot see your tasks,
            watches or other workspace data. Reports may arrive late.
          </p>
          <label>
            Send updates to
            <select
              value={channel}
              onChange={(e) => setChannel(e.target.value)}
            >
              <option value="Email">My Google account email</option>
              <option value="Telegram">My private Telegram chat</option>
            </select>
          </label>
          <label>
            City or online (optional)
            <input
              value={city}
              maxLength={64}
              onChange={(e) => setCity(e.target.value)}
            />
          </label>
          <label>
            Any title keyword (optional, comma separated)
            <input
              value={words}
              maxLength={200}
              onChange={(e) => setWords(e.target.value)}
            />
          </label>
          {kinds.map((k) => (
            <label key={k} className="fixed">
              <input
                type="checkbox"
                checked={types.includes(k)}
                onChange={() =>
                  setTypes(
                    types.includes(k)
                      ? types.filter((x) => x !== k)
                      : [...types, k],
                  )
                }
              />
              {k}
            </label>
          ))}
          <p>
            The download contains these filters, {zone} and{" "}
            {quiet.enabled
              ? "quiet hours " + quiet.start + "–" + quiet.end
              : "no quiet hours"}
            . Blank filters match all cities or titles. Only changes after setup
            qualify. Fees and seats need verification.
          </p>
          <p>
            Message preview · Aspira has public event updates matching your
            filters. Review Discover at https://aspira-eta.vercel.app/#discover
          </p>
          <button
            className="selected"
            disabled={!types.length || !zone}
            onClick={getScript}
          >
            Download {channel} script
          </button>
          {downloaded && (
            <p role="status">
              Script prepared. Delivery stays off until you install it.
            </p>
          )}
          <ol>
            <li>
              Review the downloaded text. Create a private project at{" "}
              <a
                target="_blank"
                rel="noreferrer"
                href="https://script.google.com/"
              >
                Google Apps Script
              </a>
              , replace the editor contents and save. Keep the project private.
            </li>
            {channel === "Telegram" ? (
              <li>
                Start your own bot. In Project Settings → Script Properties set
                ASPIRA_BOT_TOKEN and ASPIRA_CHAT_ID for your private chat. Never
                paste credentials into Aspira. Telegram receives the chat ID and
                generic message.
              </li>
            ) : (
              <li>
                Email goes only to the Google account running the script. Google
                processes the filters, account address and message.
              </li>
            )}
            <li>
              Run installAlerts once and review Google permissions. This enables
              future messages. Run stopAlerts to disable them. Reinstall after
              changing filters or quiet hours.
            </li>
          </ol>
          <small>
            Check Executions for errors. If delivery is uncertain, check the
            destination before reinstalling. No paid broadcasts.
          </small>
        </details>
      )}
    </section>
  );
}
