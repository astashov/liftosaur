import { IEffortScale, ISet, ISettings } from "../types";
import { MathUtils_clamp, n } from "../utils/math";
import { IDisplaySet } from "./set";

const MAX_RPE = 10;
const FAR_RIR = 5;

export type IEffortZone = "failure" | "near" | "moderate" | "far";

export const Effort_rirChoices = [0, 1, 2, 3, 4, FAR_RIR];

export function Effort_scale(settings: ISettings): IEffortScale {
  return settings.workoutSettings.effortScale ?? "rpe";
}

export function Effort_name(scale: IEffortScale): string {
  return scale === "rir" ? "RIR" : "RPE";
}

// Sets always store RPE, so scripts, history, the API and older clients read the same number on either scale.
export function Effort_convert(value: number, scale: IEffortScale): number {
  return scale === "rir" ? MAX_RPE - value : value;
}

export function Effort_print(rpe: number, scale: IEffortScale): string {
  const value = n(Math.max(0, Effort_convert(rpe, scale)));
  return scale === "rir" ? `${value} RIR` : `@${value}`;
}

export function Effort_printPreviousSet(set: ISet, scale: IEffortScale): string {
  if (scale === "rir") {
    return set.completedRpe != null ? `${Effort_rirLabel(set.completedRpe)} RIR` : "";
  }
  if (set.completedRpe != null) {
    return `${Effort_print(set.completedRpe, scale)}+`;
  }
  return set.rpe != null ? Effort_print(set.rpe, scale) : "";
}

export function Effort_rirLabel(rpe: number): string {
  const rir = Effort_convert(rpe, "rir");
  return rir >= FAR_RIR ? `${FAR_RIR}+` : n(rir);
}

export function Effort_rirAccessibilityLabel(rpe: number, isSelected?: boolean): string {
  const label = Effort_rirLabel(rpe);
  return `${label} ${label === "1" ? "rep" : "reps"} in reserve${isSelected ? ", selected" : ""}`;
}

export function Effort_displaySetRir(set: IDisplaySet, isNext: boolean): string | undefined {
  if (set.rpe == null) {
    return undefined;
  }
  if (isNext) {
    return n(Math.max(0, Effort_convert(Number(set.rpe), "rir")));
  }
  return set.isRpeLogged ? Effort_rirLabel(Number(set.rpe)) : undefined;
}

export function Effort_zone(rpe: number): IEffortZone {
  const rir = Effort_convert(rpe, "rir");
  if (rir <= 0) {
    return "failure";
  }
  if (rir <= 2) {
    return "near";
  }
  return rir < FAR_RIR ? "moderate" : "far";
}

export function Effort_closeness(rpe: number): number {
  return MathUtils_clamp((FAR_RIR - Effort_convert(rpe, "rir")) / FAR_RIR, 0, 1);
}

// The prompt shows 0 when there is no target. On the RIR scale 0 is a real answer, so "Done" has to save it.
export function Effort_promptedRpe(set: ISet | undefined, scale: IEffortScale): number | undefined {
  return set?.completedRpe ?? set?.rpe ?? (scale === "rir" ? MAX_RPE : undefined);
}

export function Effort_canRate(set: ISet): boolean {
  return !!set.isCompleted && set.setTimer == null && set.completedSetTimer == null;
}

export function Effort_setToRate(sets: ISet[]): ISet | undefined {
  const last = sets
    .filter((set) => set.isCompleted)
    .reduce<
      ISet | undefined
    >((memo, set) => (memo == null || (set.timestamp ?? 0) >= (memo.timestamp ?? 0) ? set : memo), undefined);
  return last != null && last.completedRpe == null && Effort_canRate(last) ? last : undefined;
}

export function Effort_rate(set: ISet, rpe: number): ISet {
  const isSame = set.completedRpe != null && Effort_rirLabel(set.completedRpe) === Effort_rirLabel(rpe);
  return { ...set, completedRpe: isSame ? undefined : rpe };
}
