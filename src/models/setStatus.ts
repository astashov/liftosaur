import { ISet, ISetStatusValue } from "../types";
import { Weight_gte } from "./weight";

export type ISetsStatus = "success" | "in-range" | "failed" | "not-finished";

const statusByValue: Record<ISetStatusValue, ISetsStatus> = { [-1]: "failed", 0: "in-range", 1: "success" };

export function SetStatus_automatic(set: ISet): ISetsStatus {
  if (!set.isCompleted) {
    return "not-finished";
  }
  const { completedReps, completedWeight } = set;
  if (completedReps == null || completedWeight == null) {
    return "failed";
  }
  if (set.weight != null && !Weight_gte(completedWeight, set.weight)) {
    return "failed";
  }
  if (set.reps == null || completedReps >= set.reps) {
    return "success";
  }
  return set.minReps != null && completedReps >= set.minReps ? "in-range" : "failed";
}

export function SetStatus_of(set: ISet): ISetsStatus {
  return set.isCompleted && set.statusOverride != null ? statusByValue[set.statusOverride] : SetStatus_automatic(set);
}

export function SetStatus_ofSets(sets: ISet[]): ISetsStatus {
  const statuses = sets.map(SetStatus_of);
  if (statuses.length === 0 || statuses.includes("not-finished")) {
    return "not-finished";
  }
  if (statuses.includes("failed")) {
    return "failed";
  }
  return statuses.includes("in-range") ? "in-range" : "success";
}

export function SetStatus_clampValue(value: number): ISetStatusValue {
  const rounded = Math.round(value);
  return rounded > 0 ? 1 : rounded < 0 ? -1 : 0;
}

export function SetStatus_override(set: ISet, value: number): ISet {
  return { ...set, statusOverride: SetStatus_clampValue(value) };
}
