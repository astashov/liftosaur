import { IStorage } from "../types";
import { INativeEffect } from "./nativeEffects";

export type IWorkoutMergeChange = "none" | "ended" | "replaced";

type IProgressStorage = Pick<IStorage, "progress">;

export function WorkoutMerge_change(oldStorage: IProgressStorage, newStorage: IProgressStorage): IWorkoutMergeChange {
  const oldWorkout = oldStorage.progress?.[0];
  const newWorkouts = newStorage.progress ?? [];
  if (oldWorkout == null || newWorkouts.some((p) => p.startTime === oldWorkout.startTime)) {
    return "none";
  }
  return newWorkouts.length === 0 ? "ended" : "replaced";
}

export function WorkoutMerge_effects(oldStorage: IProgressStorage, newStorage: IProgressStorage): INativeEffect[] {
  switch (WorkoutMerge_change(oldStorage, newStorage)) {
    case "none":
      return [];
    case "ended":
      return [{ type: "discardWorkout" }];
    case "replaced":
      return newStorage.progress[0].timer == null ? [{ type: "stopTimer" }] : [];
  }
}
