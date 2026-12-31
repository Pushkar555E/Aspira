import { words } from "./learner.ts";

export function pagesForOCR(text: string, count: number) {
  const pages = [
    ...new Set(
      text.split(",").map((x) => (/^\d{1,3}$/.test(x.trim()) ? Number(x) : 0)),
    ),
  ];
  if (pages.length > 5 || pages.some((n) => n < 1 || n > count))
    throw Error(
      "Choose up to five page numbers from 1 to " +
        count +
        ", separated by commas.",
    );
  return pages.sort((a, b) => a - b);
}
export function linesFromScan(text: string) {
  return text
    .split(/[\n•▪]+/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter((line) => /[\p{L}\p{N}]/u.test(line));
}
export function estimate(title: string, weak?: string) {
  const normalized = title.toLowerCase();
  const practice = words(weak).some(
    (word) => word.length > 1 && normalized.includes(word.toLowerCase()),
  );
  const demanding =
    /\b(advanced|proofs?|derivations?|derive|implementation|implement|projects?|labs?|design|optimization|problem solving|numerical)\b/i.test(
      title,
    );
  const broad = title.length > 80 || title.split(/[,;•]/).length >= 3;
  const intro =
    /\b(introduction|overview|basics?|intro|definitions?|review|fundamentals)\b/i.test(
      title,
    );
  const level =
    demanding || broad ? "Challenging" : intro ? "Introductory" : "Standard";
  const duration =
    /(?:^|[\s(\[])(\d{1,4}(?:\.\d{1,2})?)\s*(hours?|hrs?|h|minutes?|mins?)\s*[)\]]?\s*$/i.exec(
      title,
    );
  if (duration) {
    const minutes = Math.round(
      Number(duration[1]) * (/^h/i.test(duration[2]) ? 60 : 1),
    );
    if (minutes > 0 && minutes <= 1440)
      return { level, minutes, reason: "duration in title" };
  }
  const reason = demanding
    ? "applied or advanced material"
    : broad
      ? "several concepts"
      : intro
        ? "overview or basics"
        : "default pace";
  return {
    level,
    minutes: (demanding || broad ? 75 : intro ? 30 : 45) + (practice ? 15 : 0),
    reason: reason + (practice ? " + 15 min for a practice subject" : ""),
  };
}
