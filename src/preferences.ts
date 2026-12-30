export type Preferences = {
  name: string;
  tone: "Friendly" | "Direct";
  detail: "Brief" | "Detailed";
  language: "English" | "Hindi";
  policy: "Manual" | "Review" | "Automatic";
  paused: boolean;
  minutes?: number;
  interest?: string;
};
export const defaults: Preferences = {
  name: "Aspira",
  tone: "Friendly",
  detail: "Detailed",
  language: "English",
  policy: "Review",
  paused: false,
};
export function validPreferences(p: Preferences) {
  return (
    !!p &&
    typeof p.name === "string" &&
    !!p.name.trim() &&
    p.name.length <= 32 &&
    ["Friendly", "Direct"].includes(p.tone) &&
    ["Brief", "Detailed"].includes(p.detail) &&
    ["English", "Hindi"].includes(p.language) &&
    ["Manual", "Review", "Automatic"].includes(p.policy) &&
    typeof p.paused === "boolean" &&
    (p.minutes === undefined ||
      (Number.isInteger(p.minutes) && p.minutes >= 1 && p.minutes <= 240)) &&
    (p.interest === undefined ||
      (typeof p.interest === "string" &&
        !!p.interest.trim() &&
        p.interest.length <= 60))
  );
}
export function active(p: Preferences) {
  return p.paused ? defaults : p;
}
