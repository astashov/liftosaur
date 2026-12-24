import { IHistoryEntry, ISet } from "../types";

function completeAsPlanned(set: ISet): ISet {
  if (set.reps == null || set.weight == null) {
    return set;
  }
  return { ...set, completedReps: set.reps, completedWeight: set.weight, isCompleted: true };
}

export function PreviewExerciseCompletion_complete(entry: IHistoryEntry): IHistoryEntry {
  return {
    ...entry,
    sets: entry.sets.map(completeAsPlanned),
    warmupSets: entry.warmupSets.map(completeAsPlanned),
  };
}
