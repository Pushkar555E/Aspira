import type { Listing } from "./discovery";
import type { Settings } from "./plan";

export const prompts = {
  name: ["Preferred name", "What should I call you?", "A nickname is fine"],
  wishes: [
    "Wishes",
    "What would you like to make time for?",
    "Build my first app",
  ],
  ambition: [
    "Ambition",
    "What is your longer-term ambition?",
    "Become a cloud engineer",
  ],
  priority: [
    "Current goal",
    "What would you like to achieve next?",
    "Prepare for semester exams",
  ],
  skills: [
    "Skills and strengths",
    "What do you already feel confident about?",
    "Python, web design",
  ],
  weak: [
    "Subjects to practise",
    "Which subjects need more attention?",
    "Mathematics, networks",
  ],
  habits: [
    "Study habits",
    "What helps you learn?",
    "Short sessions after dinner",
  ],
  city: ["Event city", "Where would you like to attend events?", "Kolkata"],
  interests: [
    "Event interests",
    "Which topics or organizers interest you?",
    "Cloud, AWS, accessibility",
  ],
  avoid: [
    "Topics to avoid",
    "Which event titles should I stop recommending?",
    "Recruitment, sales",
  ],
  swag: [
    "Swag wishes",
    "What merchandise would you like?",
    "T-shirts, stickers",
  ],
} as const;
export type Field = keyof typeof prompts;
export const fields = Object.keys(prompts) as Field[];
export const benefits = ["Certificate", "Food", "Merchandise"] as const;
export type Benefit = (typeof benefits)[number];
export const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export type Busy = { days: number[]; start: string; end: string };
export type Learner = Partial<Record<Field, string>> & {
  paused: boolean;
  classes: Busy[];
  perks: Benefit[];
  budget?: number;
};
export const blank: Learner = { paused: false, classes: [], perks: [] };
const time = (v: string) =>
  typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const minutes = (v: string) => Number(v.slice(0, 2)) * 60 + Number(v.slice(3));
export function validLearner(p: Learner) {
  return (
    !!p &&
    typeof p.paused === "boolean" &&
    Object.keys(p).every((k) =>
      [...fields, "paused", "classes", "perks", "budget"].includes(k),
    ) &&
    fields.every((k) => {
      const v = p[k];
      return (
        v === undefined ||
        (typeof v === "string" &&
          !!v.trim() &&
          v.length <= (k === "name" ? 48 : k === "city" ? 64 : 400))
      );
    }) &&
    (p.budget === undefined ||
      (Number.isSafeInteger(p.budget) &&
        p.budget >= 0 &&
        p.budget <= 10000000)) &&
    Array.isArray(p.perks) &&
    p.perks.every((k) => benefits.includes(k)) &&
    new Set(p.perks).size === p.perks.length &&
    Array.isArray(p.classes) &&
    p.classes.length <= 21 &&
    p.classes.every(
      (b) =>
        b &&
        Object.keys(b).every((k) => ["days", "start", "end"].includes(k)) &&
        Array.isArray(b.days) &&
        b.days.length > 0 &&
        new Set(b.days).size === b.days.length &&
        b.days.every((n) => Number.isInteger(n) && n >= 0 && n <= 6) &&
        time(b.start) &&
        time(b.end) &&
        b.start < b.end,
    )
  );
}
export function personal(s?: Settings) {
  const p = s?.learner;
  if (p && !p.paused) return p;
}
export function classesOn(s: Settings, date: string) {
  const day = new Date(date + "T12:00:00Z").getUTCDay();
  return (personal(s)?.classes ?? [])
    .filter((b) => b.days.includes(day))
    .map((b) => ({
      start: minutes(b.start),
      end: minutes(b.end),
      kind: "College",
    }));
}
export function duringClass(
  s: Settings,
  t: { date: string; start: number; end: number },
) {
  return classesOn(s, t.date).some((b) => t.start < b.end && t.end > b.start);
}
export const words = (s?: string) =>
  s
    ?.split(/[,;\n]/)
    .map((k) => k.trim())
    .filter(Boolean) ?? [];
export function reasons(e: Listing, p?: Learner) {
  if (!p || p.paused) return [];
  const contains = (word: string) =>
    e.title.toLowerCase().includes(word.toLowerCase());
  if (words(p.avoid).some(contains)) return [];
  const matches = words(p.interests)
    .filter(contains)
    .map((k) => "Title · " + k);
  for (const k of p.perks)
    if (e.evidence[k].value === "Offered") matches.push(k + " offered");
  return matches;
}
