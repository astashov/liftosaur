import * as v from "valibot";
import { IExerciseType, IHistoryEntry, IHistoryRecord, ISet, ISettings, IStats } from "../../src/types";
import { IEvaluatedProgram, Program_getDayExercisesInOrder, Program_nextHistoryEntry } from "../../src/models/program";
import {
  Progress_getDayData,
  Progress_getEntryId,
  Progress_reindexEntries,
  Progress_swapEntryExercise,
} from "../../src/models/progress";
import { History_createAdhocEntry, History_findLastEntryForExerciseType } from "../../src/models/history";
import { Equipment_getUnitOrDefaultForExerciseType } from "../../src/models/equipment";
import { Exercise_eq, Exercise_get, Exercise_getIsUnilateral } from "../../src/models/exercise";
import { Reps_newSet } from "../../src/models/set";
import { Weight_roundConvertTo } from "../../src/models/weight";
import { CollectionUtils_removeAt } from "../../src/utils/collection";
import { IApiResult, VWeightString, err, issuesToMessage, ok } from "./apiv1Common";

const MAX_NEW_SETS = 50;

const VNewEntryId = v.pipe(
  v.string(),
  v.regex(/^[a-z]{8}$/, "A new entryId must be 8 lowercase letters, like the app generates")
);

const VNewSet = v.object({
  reps: v.optional(v.pipe(v.number(), v.integer(), v.minValue(0))),
  weight: v.optional(VWeightString),
});

export const VWorkoutEntryWrite = v.object({
  entryId: v.pipe(v.string(), v.minLength(1)),
  append: v.optional(v.boolean()),
  exerciseId: v.optional(v.string()),
  sets: v.optional(v.pipe(v.array(VNewSet), v.minLength(1), v.maxLength(MAX_NEW_SETS))),
  index: v.optional(v.pipe(v.number(), v.integer(), v.minValue(0))),
});

export type IWorkoutEntryWrite = v.InferOutput<typeof VWorkoutEntryWrite>;
type INewSet = v.InferOutput<typeof VNewSet>;

export interface IWorkoutEntryContext {
  settings: ISettings;
  stats: IStats;
  evaluated: IEvaluatedProgram;
  history: IHistoryRecord[];
}

function findEntryIndex(progress: IHistoryRecord, entryId: string): IApiResult<number> {
  const matches = progress.entries.filter((entry) => entry.id === entryId).length;
  if (matches === 0) {
    return err(404, "entry_not_found", `No entry '${entryId}' in the current workout`);
  }
  if (matches > 1) {
    return err(
      409,
      "ambiguous_entry",
      `'${entryId}' matches ${matches} exercises in this workout; change it in the app`
    );
  }
  return ok(progress.entries.findIndex((entry) => entry.id === entryId));
}

function completedSetsError(entry: IHistoryEntry, settings: ISettings, consequence: string): IApiResult<never> {
  const name = Exercise_get(entry.exercise, settings.exercises).name;
  const count = entry.sets.filter((set) => set.isCompleted).length;
  return err(
    409,
    "entry_has_completed_sets",
    `${name} has ${count} completed ${count === 1 ? "set" : "sets"}, and ${consequence}. Un-complete them first, or leave ${name} as it is and add another exercise`
  );
}

function hasCompletedSets(entry: IHistoryEntry): boolean {
  return entry.sets.some((set) => set.isCompleted);
}

function buildNewSets(sets: INewSet[], lastSet: ISet, exerciseType: IExerciseType, settings: ISettings): ISet[] {
  const isUnilateral = Exercise_getIsUnilateral(exerciseType, settings);
  const unit = Equipment_getUnitOrDefaultForExerciseType(settings, exerciseType);
  return sets.reduce<ISet[]>((memo, { reps, weight }, index) => {
    const previous = memo[index - 1] ?? lastSet;
    const set: ISet = {
      ...Reps_newSet(isUnilateral, index),
      reps: reps ?? previous.reps,
      originalWeight: weight ?? previous.originalWeight,
      weight: weight != null ? Weight_roundConvertTo(weight, settings, unit, exerciseType) : previous.weight,
      setTimer: previous.setTimer,
      isOverflowSetTimer: previous.isOverflowSetTimer,
    };
    return [...memo, set];
  }, []);
}

function addEntry(
  progress: IHistoryRecord,
  write: IWorkoutEntryWrite,
  exerciseType: IExerciseType,
  { settings, history }: IWorkoutEntryContext
): IHistoryRecord {
  const adhocEntry = History_createAdhocEntry(
    exerciseType,
    progress.entries.length,
    History_findLastEntryForExerciseType(history, exerciseType, progress.id),
    Exercise_getIsUnilateral(exerciseType, settings),
    Equipment_getUnitOrDefaultForExerciseType(settings, exerciseType)
  );
  const sets =
    write.sets != null ? buildNewSets(write.sets, adhocEntry.sets[0], exerciseType, settings) : adhocEntry.sets;
  return Progress_reindexEntries(progress, [...progress.entries, { ...adhocEntry, id: write.entryId, sets }]);
}

function moveEntry(progress: IHistoryRecord, from: number, to: number): IHistoryRecord {
  const rest = CollectionUtils_removeAt(progress.entries, from);
  return Progress_reindexEntries(progress, [...rest.slice(0, to), progress.entries[from], ...rest.slice(to)]);
}

// Swapping back to the exercise the entry came from gives it its program sets and progression again.
function programEntry(
  progress: IHistoryRecord,
  entry: IHistoryEntry,
  exerciseType: IExerciseType,
  { settings, stats, evaluated }: IWorkoutEntryContext
): IHistoryEntry | undefined {
  const programExercise = Program_getDayExercisesInOrder(evaluated, progress.day).find(
    (e) => Exercise_eq(e.exerciseType, exerciseType) && Progress_getEntryId(e.exerciseType, e.label) === entry.id
  );
  if (programExercise == null) {
    return undefined;
  }
  const dayData = Progress_getDayData(progress);
  const { startTime } = progress;
  const rebuilt = Program_nextHistoryEntry(
    evaluated,
    dayData,
    entry.index,
    programExercise,
    stats,
    settings,
    startTime
  );
  const hasCompletedWarmup = entry.warmupSets.some((set) => set.isCompleted);
  return {
    ...rebuilt,
    notes: entry.notes,
    superset: entry.superset,
    warmupSets: hasCompletedWarmup ? entry.warmupSets : rebuilt.warmupSets,
  };
}

function swapEntry(
  progress: IHistoryRecord,
  entryIndex: number,
  exerciseType: IExerciseType,
  context: IWorkoutEntryContext
): IApiResult<IHistoryRecord> {
  const { settings, evaluated, history } = context;
  const entry = progress.entries[entryIndex];
  if (Exercise_eq(entry.exercise, exerciseType)) {
    return ok(progress);
  }
  if (hasCompletedSets(entry)) {
    const newName = Exercise_get(exerciseType, settings.exercises).name;
    return completedSetsError(entry, settings, `a swap would log them as ${newName}`);
  }
  const prevEntry = History_findLastEntryForExerciseType(history, exerciseType, progress.id);
  const swapped =
    programEntry(progress, entry, exerciseType, context) ??
    Progress_swapEntryExercise(
      entry,
      exerciseType,
      settings,
      evaluated,
      prevEntry,
      !!settings.workoutSettings.shouldKeepProgramExerciseId
    );
  return ok({ ...progress, entries: progress.entries.map((e, i) => (i === entryIndex ? swapped : e)) });
}

export function WorkoutEntryWrites_apply(
  progress: IHistoryRecord,
  write: IWorkoutEntryWrite,
  exerciseType: IExerciseType | undefined,
  context: IWorkoutEntryContext
): IApiResult<IHistoryRecord> {
  if (!write.append && write.sets != null) {
    return err(400, "invalid_input", "'sets' is only for a new exercise, with append: true");
  }
  if (!write.append && exerciseType == null && write.index == null) {
    return err(400, "invalid_input", "Send 'exerciseId' to swap the exercise, or 'index' to move it");
  }

  let current = progress;
  const existing = progress.entries.find((entry) => entry.id === write.entryId);
  if (write.append && existing != null && exerciseType != null && !Exercise_eq(existing.exercise, exerciseType)) {
    const name = Exercise_get(existing.exercise, context.settings.exercises).name;
    return err(409, "entry_id_taken", `'${write.entryId}' is already ${name}. Make up a new entryId`);
  }
  const isNew = !!write.append && existing == null;
  if (isNew) {
    const newId = v.safeParse(VNewEntryId, write.entryId);
    if (!newId.success) {
      return err(400, "invalid_input", issuesToMessage(newId.issues));
    }
    if (exerciseType == null) {
      return err(400, "invalid_input", "'exerciseId' is required when adding an exercise");
    }
    current = addEntry(current, write, exerciseType, context);
  }

  const entryIndex = findEntryIndex(current, write.entryId);
  if (!entryIndex.success) {
    return entryIndex;
  }
  if (!write.append && exerciseType != null) {
    const swapped = swapEntry(current, entryIndex.data, exerciseType, context);
    if (!swapped.success) {
      return swapped;
    }
    current = swapped.data;
  }
  return ok(write.index != null ? moveEntry(current, entryIndex.data, write.index) : current);
}

export function WorkoutEntryWrites_remove(
  progress: IHistoryRecord,
  entryId: string,
  settings: ISettings
): IApiResult<IHistoryRecord> {
  const entryIndex = findEntryIndex(progress, entryId);
  if (!entryIndex.success) {
    return entryIndex;
  }
  const entry = progress.entries[entryIndex.data];
  if (hasCompletedSets(entry)) {
    return completedSetsError(entry, settings, "removing it would delete them");
  }
  const remaining = Progress_reindexEntries(progress, CollectionUtils_removeAt(progress.entries, entryIndex.data));
  const isLastOfGroup =
    entry.superset != null && remaining.entries.filter((e) => e.superset === entry.superset).length === 1;
  if (!isLastOfGroup) {
    return ok(remaining);
  }
  return ok({
    ...remaining,
    entries: remaining.entries.map((e) => (e.superset === entry.superset ? { ...e, superset: undefined } : e)),
  });
}
