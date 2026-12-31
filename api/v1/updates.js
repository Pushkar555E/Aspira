import { publicJSON } from "../../monitor.mjs";
const reportURL =
  "https://raw.githubusercontent.com/Pushkar555E/Aspira/aspira-feed/events.json";
const kinds = [
  "Registration link appeared",
  "New listing",
  "Starts within 24 hours",
];
function valid(row) {
  try {
    const u = new URL(row.source);
    return (
      u.protocol === "https:" &&
      !u.username &&
      !u.password &&
      !u.hash &&
      !u.search &&
      row.source.length <= 500 &&
      ["foss", "hack"].includes(row.name) &&
      typeof row.title === "string" &&
      row.title.length <= 96 &&
      typeof row.city === "string" &&
      row.city.length <= 64 &&
      Number.isSafeInteger(row.start) &&
      Number.isSafeInteger(row.end) &&
      row.end > row.start &&
      row.end < 8640000000000000
    );
  } catch {
    return false;
  }
}
export function publicReport(data, now) {
  if (
    data.version !== 1 ||
    !Number.isSafeInteger(data.at) ||
    data.at > now + 60000 ||
    !data.sources?.hack ||
    !data.sources?.foss ||
    data.items.length > 160 ||
    data.changes.length > 80
  )
    throw Error("Bad report");
  const { at, sources } = data;
  const events = data.items
    .filter(
      (e) =>
        e.name === "hack" &&
        e.seen === sources.hack.checked &&
        valid(e) &&
        e.end > now,
    )
    .map(({ title, city, start, end, source }) => ({
      title,
      city,
      start,
      end,
      source,
    }));
  const changes = data.changes
    .filter(
      (e) =>
        valid(e) &&
        e.end > now &&
        Number.isSafeInteger(e.at) &&
        e.at <= at &&
        kinds.includes(e.kind),
    )
    .map(({ kind, name, at, title, city, source, start, end }) => ({
      kind,
      name,
      at,
      title,
      city,
      source,
      start,
      end,
    }));
  return { at, sources, events, changes };
}
const xml = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
export function rss(report) {
  const items = report.changes.map((c) => {
    const link = xml(c.source);
    const attribution =
      c.name === "hack"
        ? "Hack Club Hackathons · https://hackathons.hackclub.com/"
        : "FOSS United · https://fossunited.org/events";
    return (
      "<item><title>" +
      xml(c.kind + " — " + c.title) +
      "</title><link>" +
      link +
      '</link><guid isPermaLink="false">' +
      xml(JSON.stringify([c.source, c.start, c.kind, c.at])) +
      "</guid><pubDate>" +
      new Date(c.at).toUTCString() +
      "</pubDate><description>" +
      xml(
        c.city + " · " + new Date(c.start).toUTCString() + " · " + attribution,
      ) +
      "</description></item>"
    );
  });
  return (
    '<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Aspira public event alerts</title><link>https://aspira-eta.vercel.app/</link><description>Public changes from FOSS United and Hack Club Hackathons (https://hackathons.hackclub.com/). Verify details with organizers.</description><lastBuildDate>' +
    new Date(report.at).toUTCString() +
    "</lastBuildDate>" +
    items.join("") +
    "</channel></rss>"
  );
}
export default async function handler(req, res) {
  const query = new URL(req.url, "https://aspira-eta.vercel.app").search;
  if (req.method !== "GET" || !["", "?format=rss"].includes(query))
    return res.status(400).json({ error: "Use GET or ?format=rss" });
  try {
    const raw = await publicJSON(reportURL, 320000);
    const report = publicReport(raw, Date.now());
    res.setHeader("Cache-Control", "public, max-age=0, s-maxage=300");
    if (query) {
      res.setHeader("Content-Type", "application/rss+xml; charset=utf-8");
      return res.status(200).send(rss(report));
    }
    return res.status(200).json(report);
  } catch {
    return res.status(503).json({ error: "Public report unavailable" });
  }
}
