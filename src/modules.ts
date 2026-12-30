export const initialModules = {
  Study: true,
  Discover: true,
  Assistant: true,
  Rewards: false,
};
export type Modules = typeof initialModules;
export const moduleNames = Object.keys(initialModules) as (keyof Modules)[];
export function validModules(m: Modules) {
  return !!m && moduleNames.every((k) => typeof m[k] === "boolean");
}
export function enabled(m: Modules, view: string) {
  return !Object.hasOwn(initialModules, view) || m[view as keyof Modules];
}
