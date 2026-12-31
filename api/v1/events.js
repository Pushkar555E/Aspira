// Public information only. Never accept a destination or forward incoming headers.
const origin = "https://fossunited.org";
const route = /^\/c\/[a-z0-9_-]{1,70}\/[a-z0-9_-]{1,110}$/i;
const clean = (s) =>
  s
    .replace(/<[^>]{1,1024}>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
function cards(html) {
  const result = new Map();
  for (const m of html.matchAll(
    /<a class="v3-event-card" href="([^"]{1,220})"[^>]*>([\s\S]*?)<\/a>/g,
  )) {
    const path = m[1],
      body = m[2];
    if (!route.test(path)) continue;
    const title = clean(
      body.match(/class="v3-event-card__title">([^<]{1,180})</)?.[1] ?? "",
    );
    const city = clean(
      body.match(/class="chapter-brand-block" title="([^"]{1,64})"/)?.[1] ?? "",
    );
    if (city && title && title.length <= 96)
      result.set(path, { path, title, city });
  }
  return [...result.values()];
}
function details(card, html) {
  const times = [
    ...html.matchAll(/<time datetime="(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)"/g),
  ]
    .slice(0, 2)
    .map((m) => Date.parse(m[1] + "+05:30"));
  if (times.length !== 2 || !(times[1] > times[0])) return;
  const actions =
    html.split('aria-label="Event actions">')[1]?.split("</div>")[0] ?? "";
  const labels = clean(actions);
  const register = [
    ...actions.matchAll(/<a\s+href="([^"]+)"([^>]*)>([^<]+)<\/a>/g),
  ].some(
    ([, href, attrs, label]) =>
      !/disabled|hidden/i.test(attrs) &&
      ((href === card.path + "/rsvp" && label.trim() === "Register") ||
        (/^\/dashboard\/buy-tickets\?event=[\w-]+$/.test(href) &&
          label.trim() === "Buy Ticket")),
  );
  const closed =
    /\b(sold out|registrations? closed|rsvp closed|tickets closed)\b/i.test(
      labels,
    );
  const waiting = /\bwait\s?list\b/i.test(labels);
  const soon = /\b(coming soon|opens soon|opens on)\b/i.test(labels);
  const signals = [closed, waiting, soon, register].filter(Boolean).length;
  const state =
    signals !== 1
      ? "Unknown"
      : waiting
        ? "Waitlisted"
        : closed
          ? "Closed"
          : soon
            ? "Announced"
            : "Open";
  const about =
    html
      .split('class="v3-text-primary v3-html-content"')[1]
      ?.split("</div>")[0] ?? "";
  const lines = about
    .slice(about.indexOf(">") + 1)
    .split(/<\/(?:p|li)>|<br\s*\/?>|[.!?\n]/i)
    .map(clean);
  const facts = {};
  // Whole affirmative statements only. Never infer free entry from "free software".
  for (const line of lines) {
    if (
      /^(entry is free|free entry|free admission|registration is free|free registration|no registration fee|this is a free event)$/i.test(
        line,
      )
    )
      facts.Fee = "Free";
    if (
      /^(free )?(lunch|food|meals|refreshments) (will be |are |is )?(provided|included)$/i.test(
        line,
      )
    )
      facts.Food = "Offered";
    if (
      /^(free )?(swag|merchandise|stickers|t-shirts?) (will be |are |is )?(provided|included|available for all attendees)$/i.test(
        line,
      )
    )
      facts.Merchandise = "Offered";
    if (
      /^(participation )?certificates (will be |are )?(provided|included)$/i.test(
        line,
      )
    )
      facts.Certificate = "Offered";
    if (/^(open to everyone|everyone is welcome)$/i.test(line))
      facts.Eligibility = "Everyone";
  }
  if (/buy ticket/i.test(labels) && facts.Fee === "Free") delete facts.Fee;
  return {
    source: origin + card.path,
    title: card.title,
    city: card.city,
    start: times[0],
    end: times[1],
    state,
    facts,
  };
}
async function page(path, deadline) {
  if (path !== "/events" && !route.test(path)) throw Error("Invalid path");
  const r = await fetch(origin + path, {
    redirect: "error",
    credentials: "omit",
    signal: AbortSignal.timeout(
      Math.max(1, Math.min(14000, deadline - Date.now())),
    ),
    headers: {
      "User-Agent":
        "AspiraEvents/0.15 (+https://github.com/Pushkar555E/Aspira)",
    },
  });
  if (
    !r.ok ||
    !r.headers.get("content-type")?.startsWith("text/html") ||
    !r.body
  )
    throw Error("Source status " + r.status);
  let size = 0,
    html = "";
  const decoder = new TextDecoder();
  for await (const chunk of r.body) {
    size += chunk.length;
    if (size > 400000) throw Error("Response too large");
    html += decoder.decode(chunk, { stream: true });
  }
  return html + decoder.decode();
}
async function collect() {
  const deadline = Date.now() + 51000;
  const index = await page("/events", deadline);
  if (!index.includes('class="v3-event-card"')) throw Error("No listings");
  const candidates = cards(index);
  const events = [];
  for (const card of candidates.slice(0, 4)) {
    if (Date.now() + 6100 >= deadline) break;
    await new Promise((resolve) => setTimeout(resolve, 5200));
    try {
      const event = details(card, await page(card.path, deadline));
      if (event) events.push(event);
    } catch (error) {
      if (!events.length) throw error;
      break;
    }
  }
  if (!events.length) throw Error("No verified details");
  return {
    checked: Date.now(),
    events,
    partial: events.length < candidates.length,
  };
}
let reason = "Unavailable";
let pending,
  cache,
  until = 0;
async function snapshot() {
  if (Date.now() < until) return cache;
  if (!pending)
    pending = collect()
      .then((value) => {
        cache = value;
        until = Date.now() + 1500000;
        return value;
      })
      .catch((error) => {
        reason =
          /^Source status [0-9]{3}$|^No listings$|^No verified details$/.test(
            error.message,
          )
            ? error.message
            : error.name === "TimeoutError"
              ? "Source timeout"
              : "Network error";
        cache = null;
        until = Date.now() + 300000;
        return null;
      })
      .finally(() => {
        pending = undefined;
      });
  return pending;
}
export default async function handler(req, res) {
  if (req.method !== "GET" || req.url.includes("?"))
    return res.status(400).json({ error: "Use GET without parameters" });
  const data = await snapshot();
  res.setHeader(
    "Cache-Control",
    data
      ? "public, max-age=0, s-maxage=1500"
      : "public, max-age=0, s-maxage=300",
  );
  return data
    ? res.status(200).json(data)
    : res.status(503).json({ error: "Organizer unavailable", reason });
}
export { cards, details };
