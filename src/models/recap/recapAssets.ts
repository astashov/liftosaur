import { IRecapDefinition } from "./recapTypes";

const ART = [
  "balanced",
  "bench-bottom",
  "bench-top",
  "book",
  "cake",
  "club-near",
  "club",
  "deadlift-bottom",
  "deadlift-top",
  "door",
  "doorframe",
  "early",
  "evening",
  "flex",
  "hourglass",
  "hug",
  "legs",
  "lunch",
  "night",
  "phone",
  "piles",
  "podium",
  "point",
  "press-rack",
  "press-top",
  "pull",
  "push",
  "selfie",
  "squat-bottom",
  "squat-top",
  "tent",
  "walk",
  "weekday",
  "wheelbarrow",
];

const CLIPS = [
  "bench-gray",
  "bench-pale",
  "deadlift-gray",
  "deadlift-pale",
  "door-kick-lilac",
  "press-gray",
  "press-pale",
  "squat-gray",
  "squat-pale",
];

export const RecapAssets_musicPath = "/images/recap/music.m4a";

export function RecapAssets_artPath(name: string): string {
  return `/images/recap/hd/${name}.webp`;
}

export function RecapAssets_clipPath(name: string): string {
  return `/images/recap/video/${name}.mp4`;
}

export function RecapAssets_paths(): string[] {
  return [...ART.map(RecapAssets_artPath), ...CLIPS.map(RecapAssets_clipPath), RecapAssets_musicPath];
}

export function RecapAssets_fileName(path: string): string {
  return path.replace(/^\/images\/recap\//, "").replace(/\//g, "_");
}

export type IRecapAssetsAction = "download" | "delete" | "none";

export function RecapAssets_action(now: number, def: IRecapDefinition, qualifies: boolean): IRecapAssetsAction {
  if (now >= def.showUntil) {
    return "delete";
  }
  return qualifies && now >= def.showFrom ? "download" : "none";
}

export function RecapAssets_missing(present: ReadonlySet<string>): string[] {
  return RecapAssets_paths().filter((p) => !present.has(RecapAssets_fileName(p)));
}

export function RecapAssets_uri(
  path: string,
  present: ReadonlySet<string>,
  localDir: string | undefined,
  remote: (assetPath: string) => string
): string {
  const name = RecapAssets_fileName(path);
  return localDir != null && present.has(name) ? `file://${localDir}/${name}` : remote(path);
}
