import {
  Exercise_onerm,
  Exercise_get,
  Exercise_getIsUnilateral,
  Exercise_toKey,
  Exercise_eq,
  Exercise_fullName,
} from "./exercise";
import { Reps_findNextEntryAndSet, Reps_isEmptyOrFinished, Reps_isEmpty, Reps_displayWeight } from "./set";
import { SetStatus_override } from "./setStatus";
import {
  Weight_build,
  Weight_buildAny,
  Weight_eq,
  Weight_lt,
  Weight_gt,
  Weight_multiply,
  Weight_increment,
  Weight_isPct,
  Weight_buildPct,
  Weight_decrement,
  Weight_is,
  Weight_round,
  Weight_roundConvertTo,
  Weight_getTrainingMax,
  Weight_getOneRepMax,
  Weight_rpeMultiplier,
  Weight_convertToWeight,
  Weight_display,
  Weight_realizeLoad,
  Weight_rpePct,
  Weight_evaluateWeight,
  Weight_op,
  Weight_roundWarmup,
} from "./weight";
import { EquipmentLoadText_line } from "./equipmentLoadText";
import { DateUtils_fromYYYYMMDD, DateUtils_fromYYYYMMDDStr } from "../utils/date";
import { lf, lb, LensBuilder } from "lens-shmens";
import { ObjectUtils_isEqual, ObjectUtils_entriesNonnull, ObjectUtils_keys, ObjectUtils_clone } from "../utils/object";
import { IDispatch } from "../ducks/types";
import { ScriptRunner } from "../parser";

import {
  emptyProgramId,
  IEvaluatedProgram,
  Program_getProgramDay,
  Program_getProgramDayUsedExercises,
  Program_getProgramExerciseForKeyAndDay,
  Program_getAllProgramExercisesWithType,
  Program_createEmptyProgram,
  Program_evaluate,
  Program_runAllFinishDayScripts,
  Program_getDayExercisesInOrder,
  Program_getDayData,
  Program_nextHistoryEntry,
} from "./program";
import { IState, updateProgress, updateState } from "./state";
import {
  IWeight,
  IHistoryEntry,
  ISettings,
  IHistoryRecord,
  IProgressMode,
  IExerciseType,
  IProgramState,
  IEquipment,
  ISubscription,
  ISet,
  IDayData,
  IExerciseDataValue,
  IUnit,
  IStats,
  IProgram,
  IStorage,
  IWarmupSchemeSet,
} from "../types";
import { INativeEffect } from "./nativeEffects";
import { Subscriptions_hasSubscription } from "../utils/subscriptions";
import { I1RMFormula, IPercentage, IScriptErrorHandler, ITimedSetSide } from "../types";
import { Rm1Formula_fromSettings } from "./rm1Formula";
import { TimedSet_open, TimedSet_recordedFor } from "./timedSet";
import {
  History_workoutTime,
  History_createAdhocEntry,
  History_resumeWorkout,
  History_finishProgramDay,
  History_findLastEntryForExerciseType,
} from "./history";
import { WorkoutOutcome_add } from "./workoutOutcome";
import { CollectionUtils_compact, CollectionUtils_findIndexReverse } from "../utils/collection";
import { ILiftoscriptEvaluatorUpdate } from "../liftoscriptEvaluator";
import { Equipment_getUnitForExerciseType, Equipment_getUnitOrDefaultForExerciseType } from "./equipment";
import { IByTag, IByExercise } from "../pages/planner/plannerEvaluator";
import {
  IPlannerProgramExercise,
  IPlannerProgramExerciseEvaluatedSet,
  IPlannerProgramExerciseWithType,
} from "../pages/planner/models/types";
import {
  PlannerProgramExercise_getUpdateScript,
  PlannerProgramExercise_getState,
  PlannerProgramExercise_currentEvaluatedSetVariation,
  PlannerProgramExercise_currentEvaluatedSetVariationIndex,
  PlannerProgramExercise_currentExerciseVariationIndex,
  PlannerProgramExercise_currentDescriptionIndex,
  PlannerProgramExercise_warmups,
} from "../pages/planner/models/plannerProgramExercise";
import { WarmupScheme_build, WarmupScheme_reconcile } from "./warmupScheme";
import { RestTimer_forSet } from "./restTimer";
import { UidFactory_generateUid } from "../utils/generator";
import { ProgramSet_getEvaluatedWeight } from "./programSet";
import { Stats_getCurrentMovingAverageBodyweight, Stats_getEmpty } from "./stats";
import { IChangeAMRAPAction, ICompleteSetAction } from "../ducks/reducer";
import { LiftoscriptSetWrites_canWrite } from "./liftoscriptSetWrites";
import {
  LiveActivityManager_updateProgressLiveActivity,
  LiveActivityManager_updateLiveActivityForNextEntry,
} from "../utils/liveActivityManager";
import { ProgramExercise_hasUserPromptedVars } from "./programExercise";
import type { IProgressScriptFunctions, IScriptBindings } from "../liftoscriptFns";
import type { ILiftoscriptScalar } from "../liftoscriptEvaluator";
import { LiftoscriptPrint_formatLine } from "../liftoscriptPrint";
import {
  LiftoscriptExerciseName_isExercise,
  LiftoscriptExerciseName_isProgramExercise,
} from "../liftoscriptExerciseName";
import deepmerge from "deepmerge";
import { NotificationPrefs_isOn, NotificationPrefs_reminder } from "./notificationPrefs";
import { Dialog_alert } from "../utils/dialog";
import {
  ILiftoscriptRandomState,
  LiftoscriptRandom_init,
  LiftoscriptRandom_int,
  LiftoscriptRandom_seed,
} from "../liftoscriptRandom";

export type { IScriptBindings } from "../liftoscriptFns";

export interface IScriptFnContext {
  prints: string[];
  unit: IUnit;
  exerciseType?: IExerciseType;
  entryExercise?: IExerciseType;
  programExerciseKey?: string;
  random?: ILiftoscriptRandomState;
}

export function Progress_scriptExerciseContext(
  entry: IHistoryEntry,
  programExercise: IPlannerProgramExercise
): Required<Pick<IScriptFnContext, "entryExercise" | "programExerciseKey">> {
  return { entryExercise: entry.exercise, programExerciseKey: programExercise.key };
}

export interface IScriptFinishContext {
  type: "finish";
  updates: ILiftoscriptEvaluatorUpdate[];
  exerciseData: IExerciseDataValue;
  setVariationIndex: number;
  descriptionIndex: number;
}

export interface IScriptUpdateContext {
  equipment?: IEquipment;
}

type IScriptArg = number | IWeight | IPercentage;

function applyRounding(num: IScriptArg | undefined, rounder: (n: number) => number): IScriptArg {
  if (num == null) {
    return 0;
  }
  return typeof num === "number" ? rounder(num) : Weight_buildAny(rounder(num.value), num.unit);
}

function isScriptValue(v: unknown): v is IScriptArg {
  return typeof v === "number" || Weight_is(v) || Weight_isPct(v);
}

function flattenScriptArgs(args: unknown[]): IScriptArg[] {
  const result: IScriptArg[] = [];
  for (const arg of args) {
    if (Array.isArray(arg)) {
      for (const item of arg) {
        if (isScriptValue(item)) {
          result.push(item);
        }
      }
    } else if (isScriptValue(arg)) {
      result.push(arg);
    }
  }
  return result;
}

function sum(args: unknown[]): IWeight | IPercentage | number {
  const flat = flattenScriptArgs(args);
  if (flat.length === 0) {
    return 0;
  }
  return flat.reduce<IScriptArg>((acc, a) => Weight_op(undefined, acc, a, (x, y) => x + y), 0);
}

function min(args: unknown[]): IWeight | IPercentage | number {
  const flat = flattenScriptArgs(args);
  if (flat.length === 0) {
    return 0;
  }
  return flat.reduce<IScriptArg>((acc, a) => (Weight_lt(a, acc) ? a : acc), flat[0]);
}

function max(args: unknown[]): IWeight | IPercentage | number {
  const flat = flattenScriptArgs(args);
  if (flat.length === 0) {
    return 0;
  }
  return flat.reduce<IScriptArg>((acc, a) => (Weight_lt(acc, a) ? a : acc), flat[0]);
}

function zeroOrGte(a: (IWeight | number | undefined | null)[], b: (IWeight | number | undefined | null)[]): boolean {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const aVal = a[i];
    const bVal = b[i];
    if (aVal != null && bVal != null && !Weight_eq(aVal, 0) && Weight_lt(aVal, bVal)) {
      return false;
    }
  }
  return true;
}

export function Progress_createEmptyScriptBindings(
  dayData: IDayData,
  settings: ISettings,
  exercise?: IExerciseType,
  label?: string
): IScriptBindings {
  const rm1 = exercise ? Exercise_onerm(exercise, settings) : Weight_build(0, "lb");
  return {
    exercise: exercise ? Exercise_fullName(Exercise_get(exercise, settings.exercises), settings, label) : "",
    day: dayData.day,
    week: dayData.week ?? 1,
    dayInWeek: dayData.dayInWeek ?? dayData.day,
    completedWeights: [],
    originalWeights: [],
    weights: [],
    reps: [],
    minReps: [],
    RPE: [],
    amraps: [],
    logrpes: [],
    askweights: [],
    completedReps: [],
    completedRepsLeft: [],
    completedRPE: [],
    isCompleted: [],
    timers: [],
    setTime: [],
    completedSetTime: [],
    completedSetTimeLeft: [],
    w: [],
    r: [],
    cr: [],
    cw: [],
    mr: [],
    programNumberOfSets: 0,
    numberOfSets: 0,
    completedNumberOfSets: 0,
    ns: 0,
    setVariationIndex: 1,
    exerciseVariationIndex: 1,
    descriptionIndex: 1,
    bodyweight: Weight_build(0, settings.units),
    setIndex: 1,
    status: undefined,
    rm1,
    ...Progress_emptyWarmupBindings(),
  };
}

export function Progress_emptyWarmupBindings(): Pick<
  IScriptBindings,
  | "warmupWeights"
  | "warmupReps"
  | "warmupTimers"
  | "numberOfWarmupSets"
  | "completedWarmupWeights"
  | "completedWarmupReps"
  | "completedNumberOfWarmupSets"
  | "isWarmupCompleted"
> {
  return {
    warmupWeights: [],
    warmupReps: [],
    warmupTimers: [],
    numberOfWarmupSets: 0,
    completedWarmupWeights: [],
    completedWarmupReps: [],
    completedNumberOfWarmupSets: 0,
    isWarmupCompleted: [],
  };
}

export function Progress_createScriptBindings(
  dayData: IDayData,
  entry: IHistoryEntry,
  settings: ISettings,
  programNumberOfSets: number,
  bodyweight: IWeight | undefined,
  setIndex?: number,
  setVariationIndex?: number,
  descriptionIndex?: number,
  exerciseVariationIndex?: number,
  label?: string
): IScriptBindings {
  const bindings = Progress_createEmptyScriptBindings(dayData, settings, entry.exercise, label);
  for (const set of entry.sets) {
    bindings.weights.push(set.weight);
    bindings.originalWeights.push(set.originalWeight ?? Weight_build(0, settings.units));
    bindings.reps.push(set.reps);
    bindings.minReps.push(set.minReps);
    bindings.completedReps.push(set.completedReps);
    bindings.completedRepsLeft.push(set.completedRepsLeft);
    bindings.completedRPE.push(set.completedRpe);
    bindings.completedWeights.push(set.completedWeight);
    bindings.RPE.push(set.rpe);
    bindings.amraps.push(set.isAmrap ? 1 : undefined);
    bindings.logrpes.push(set.logRpe ? 1 : undefined);
    bindings.askweights.push(set.askWeight ? 1 : undefined);
    bindings.timers.push(set.timer);
    bindings.setTime.push(set.setTimer);
    bindings.completedSetTime.push(set.completedSetTimer);
    bindings.completedSetTimeLeft.push(set.completedSetTimerLeft);
    bindings.isCompleted.push(set.isCompleted ? 1 : 0);
  }
  for (const set of entry.warmupSets) {
    bindings.warmupWeights.push(set.weight);
    bindings.warmupReps.push(set.reps);
    bindings.warmupTimers.push(set.timer);
    bindings.completedWarmupWeights.push(set.completedWeight);
    bindings.completedWarmupReps.push(set.completedReps);
    bindings.isWarmupCompleted.push(set.isCompleted ? 1 : 0);
  }
  bindings.numberOfWarmupSets = entry.warmupSets.length;
  bindings.completedNumberOfWarmupSets = entry.warmupSets.filter((s) => s.isCompleted).length;
  bindings.w = bindings.weights;
  bindings.r = bindings.reps;
  bindings.cr = bindings.completedReps;
  bindings.cw = bindings.completedWeights;
  bindings.mr = bindings.minReps;
  bindings.ns = entry.sets.length;
  bindings.programNumberOfSets = programNumberOfSets;
  bindings.numberOfSets = entry.sets.length;
  bindings.completedNumberOfSets = entry.sets.filter((s) => s.isCompleted).length;
  bindings.setIndex = setIndex ?? 1;
  bindings.setVariationIndex = setVariationIndex ?? 1;
  bindings.exerciseVariationIndex = exerciseVariationIndex ?? 1;
  bindings.descriptionIndex = descriptionIndex ?? 1;
  bindings.bodyweight = bodyweight ?? Weight_build(0, settings.units);
  return bindings;
}

export function Progress_createScriptFunctions(settings: ISettings): IProgressScriptFunctions {
  function toWeight(value: IWeight | number): IWeight {
    return Weight_is(value) ? value : Weight_build(value, settings.units);
  }

  function increment(vals: IWeight | IPercentage | number, context: IScriptFnContext): IWeight | IPercentage | number {
    if (typeof vals === "number") {
      const weight = Weight_build(vals, context.unit);
      return Weight_increment(weight, settings, context.exerciseType);
    } else if (Weight_isPct(vals)) {
      return Weight_buildPct(vals.value + 1);
    } else {
      return Weight_increment(vals, settings, context.exerciseType);
    }
  }

  function decrement(vals: IWeight | IPercentage | number, context: IScriptFnContext): IWeight | IPercentage | number {
    if (typeof vals === "number") {
      const weight = Weight_build(vals, context.unit);
      return Weight_decrement(weight, settings, context.exerciseType);
    } else if (Weight_isPct(vals)) {
      return Weight_buildPct(vals.value - 1);
    } else {
      return Weight_decrement(vals, settings, context.exerciseType);
    }
  }

  const fns: IProgressScriptFunctions = {
    roundWeight: ([num], context) => {
      const unit = Equipment_getUnitForExerciseType(settings, context?.exerciseType);
      return Weight_round(toWeight(num), settings, unit ?? settings.units, context?.exerciseType);
    },
    roundConvertWeight: ([num], context) => {
      const unit = Equipment_getUnitForExerciseType(settings, context?.exerciseType);
      return Weight_roundConvertTo(toWeight(num), settings, unit ?? settings.units, context?.exerciseType);
    },
    calculateTrainingMax: ([weight, reps]) => {
      return Weight_getTrainingMax(toWeight(weight), reps || 0, settings);
    },
    calculate1RM: ([weight, reps]) => {
      return Weight_getOneRepMax(toWeight(weight), reps, Rm1Formula_fromSettings(settings));
    },
    rpeMultiplier: ([repsRaw, rpeRaw]) => {
      const reps = Weight_is(repsRaw) ? repsRaw.value : repsRaw;
      const rpe = rpeRaw == null ? 10 : Weight_is(rpeRaw) ? rpeRaw.value : rpeRaw;
      return Weight_rpeMultiplier(reps, rpe, Rm1Formula_fromSettings(settings));
    },
    floor: ([num]) => applyRounding(num, Math.floor),
    ceil: ([num]) => applyRounding(num, Math.ceil),
    round: ([num]) => applyRounding(num, Math.round),
    random: ([lo, hi], context) => {
      context.random ??= LiftoscriptRandom_init(0);
      return LiftoscriptRandom_int(context.random, lo, hi);
    },
    sum: (args) => sum(args),
    min: (args) => min(args),
    max: (args) => max(args),
    increment: ([vals], context) => increment(vals, context),
    decrement: ([vals], context) => decrement(vals, context),
    zeroOrGte: ([a, b]) => zeroOrGte(a, b),
    print: (args, context) => {
      // flat() without filtering: booleans must survive so `if (print(cond))` keeps working.
      const flatArgs: ILiftoscriptScalar[] = [...args.flat()].map((arg) => arg ?? 0);
      context.prints = context.prints || [];
      context.prints.push(LiftoscriptPrint_formatLine(flatArgs));
      return flatArgs[0] ?? 0;
    },
    isProgramExercise: ([pattern], context) => {
      if (context.programExerciseKey == null) {
        return false;
      }
      return LiftoscriptExerciseName_isProgramExercise(pattern, context.programExerciseKey, settings.exercises);
    },
    isExercise: ([pattern], context) => {
      if (context.entryExercise == null) {
        return false;
      }
      return LiftoscriptExerciseName_isExercise(pattern, context.entryExercise, settings.exercises);
    },
    sets: ([from, to, minReps, reps, isAmrap, weight, timer, rpe, logRpe], context, bindings) => {
      for (let i = 0; i < bindings.numberOfSets; i++) {
        if (i >= from - 1 && i < to) {
          const weightValue = Weight_convertToWeight(bindings.rm1, weight, context.unit);
          bindings.minReps[i] = reps !== minReps ? minReps : undefined;
          bindings.reps[i] = reps;
          bindings.originalWeights[i] = weightValue;
          bindings.weights[i] = Weight_round(weightValue, settings, context.unit, context.exerciseType);
          bindings.RPE[i] = rpe !== 0 ? rpe : undefined;
          bindings.amraps[i] = isAmrap !== 0 ? 1 : 0;
          bindings.logrpes[i] = logRpe !== 0 ? 1 : 0;
          bindings.timers[i] = timer !== 0 ? timer : undefined;
        }
      }
      return to - from;
    },
  };
  return fns;
}

export function Progress_isCurrent(progress: Pick<IHistoryRecord, "id"> | undefined): boolean {
  return progress?.id === 0;
}

export function Progress_scheduleTimerNotification(
  effects: INativeEffect[],
  progress: IHistoryRecord,
  entryIndex: number,
  mode: IProgressMode,
  settings: ISettings,
  duration: number,
  timerSinceMs: number,
  timerSeconds: number
): void {
  if (!NotificationPrefs_isOn(settings, "restTimer")) {
    effects.push({ type: "stopTimer" });
    return;
  }
  const title = "It's time for the next set!";
  let subtitle = "";
  let body = "Time to lift!";
  let subtitleHeader = "";
  let bodyHeader = "The rest is over";
  const nextEntryAndSet = Reps_findNextEntryAndSet(progress, entryIndex, mode);
  if (nextEntryAndSet != null) {
    const { entry: nextEntry, set: aSet } = nextEntryAndSet;
    const exercise = Exercise_get(nextEntry.exercise, settings.exercises);
    if (exercise) {
      subtitleHeader = "Next Set";
      const weight = Reps_displayWeight(aSet);
      subtitle = CollectionUtils_compact([
        exercise.name,
        aSet.reps != null ? `${aSet.reps}${aSet.isAmrap ? "+" : ""} reps` : undefined,
        weight != null ? Weight_display(weight) : undefined,
      ]).join(", ");
      if (weight != null) {
        const isWarmup = nextEntry.warmupSets.indexOf(aSet) !== -1;
        const load = Weight_realizeLoad(weight, settings, nextEntry.exercise, isWarmup);
        const loadText = EquipmentLoadText_line(load);
        bodyHeader = "Plates per side";
        body = loadText !== "" ? loadText : "None";
      }
    }
  }
  effects.push({
    type: "startTimer",
    params: {
      duration,
      title,
      subtitleHeader,
      subtitle,
      bodyHeader,
      body,
      ignoreDoNotDisturb: !!settings.ignoreDoNotDisturb,
      vibration: !!settings.vibration,
      volume: settings.volume,
      timerSinceMs,
      timerSeconds,
    },
  });
}

export function Progress_startTimer(
  effects: INativeEffect[],
  progress: IHistoryRecord,
  timestamp: number,
  mode: IProgressMode,
  entryIndex: number,
  setIndex: number,
  settings: ISettings,
  subscription?: ISubscription,
  timer?: number,
  isAdjusting?: boolean
): IHistoryRecord {
  const entry = progress.entries[entryIndex];
  const set = mode === "warmup" ? entry?.warmupSets[setIndex] : entry?.sets[setIndex];
  if (!isAdjusting && (!set || !set.isCompleted)) {
    return progress;
  }
  if (timer == null) {
    timer = RestTimer_forSet(Progress_isCurrent(progress) ? set : undefined, mode, entry.superset != null, settings);
  }
  if (!timer) {
    return Progress_stopTimer(effects, progress);
  }
  if (subscription && Subscriptions_hasSubscription(subscription)) {
    // A backdated start (rest resumed after the screen was locked past the target) can already be overrun,
    // so only schedule the "rest is over" notification when there's still time left — UNTimeIntervalNotificationTrigger
    // aborts on a non-positive interval.
    const timerForPush = timer - Math.round((Date.now() - timestamp) / 1000);
    if (timerForPush > 0) {
      Progress_scheduleTimerNotification(effects, progress, entryIndex, mode, settings, timerForPush, timestamp, timer);
    } else {
      // Backdated start that's already overrun: schedule nothing, but clear any earlier pending
      // notification so a stale one doesn't fire.
      effects.push({ type: "stopTimer" });
    }
  }
  const newProgress: IHistoryRecord = {
    ...progress,
    timerSince: timestamp,
    timer,
    timerMode: mode,
    timerEntryIndex: entryIndex,
    timerSetIndex: setIndex,
    ui: { ...progress.ui, nativeNotificationScheduled: undefined },
  };
  return newProgress;
}

export function Progress_getNextSupersetEntry(
  entries: IHistoryEntry[],
  entry: IHistoryEntry
): IHistoryEntry | undefined {
  const superset: string | undefined = entry.superset;
  if (superset == null) {
    return undefined;
  }
  const supersetGroups = Progress_getSupersetGroups(entries);
  const supersetGroup: IHistoryEntry[] = supersetGroups?.[superset] ?? [];
  if (supersetGroup.length <= 1) {
    return undefined;
  }
  const supersetIndex = supersetGroup?.findIndex((e) => e.id === entry!.id);
  if (supersetIndex == null || supersetIndex < 0) {
    return undefined;
  }
  return supersetGroup[(supersetIndex + 1) % supersetGroup.length];
}

export function Progress_getNextEntry(
  progress: IHistoryRecord,
  entry: IHistoryEntry,
  mode: "workout" | "warmup",
  shouldGoToNextEntry: boolean
): IHistoryEntry | undefined {
  if (Progress_isFullyEmptyOrFinishedSet(progress)) {
    return undefined;
  }
  const visitedAndFinished = new Set<IHistoryEntry>();
  let currentEntry: IHistoryEntry | undefined = entry;
  let isInitial = true;
  const supersetGroups = Progress_getSupersetGroups(progress.entries);
  while (currentEntry != null) {
    let index = progress.entries.findIndex((e) => e.id != null && e.id === currentEntry?.id);
    if (index === -1) {
      index = progress.entries.findIndex((e) => e === currentEntry);
    }
    const superset: string | undefined = currentEntry.superset;
    if (mode === "workout" && superset != null && !visitedAndFinished.has(currentEntry)) {
      const supersetGroup: IHistoryEntry[] = supersetGroups?.[superset] ?? [];
      if (supersetGroup.length > 1) {
        const supersetIndex = supersetGroup?.findIndex((e) => e.id === currentEntry?.id);
        currentEntry = supersetGroup[(supersetIndex + 1) % supersetGroup.length];
      } else {
        if (shouldGoToNextEntry) {
          currentEntry = progress.entries[(index + 1) % progress.entries.length];
        } else {
          return currentEntry;
        }
      }
    } else if (Reps_isEmptyOrFinished(currentEntry.sets)) {
      if (shouldGoToNextEntry) {
        const prevEntry: IHistoryEntry = currentEntry;
        currentEntry = progress.entries[(index + 1) % progress.entries.length];
        if (currentEntry === prevEntry) {
          return undefined;
        }
      } else {
        return undefined;
      }
    }
    if (currentEntry == null) {
      return undefined;
    }
    if (!Reps_isEmptyOrFinished(currentEntry.sets)) {
      return currentEntry;
    } else if (!isInitial) {
      visitedAndFinished.add(currentEntry);
    }
    isInitial = false;
  }
  return undefined;
}

export function Progress_getNextEntryIndex(
  progress: IHistoryRecord,
  entry: IHistoryEntry,
  mode: "workout" | "warmup"
): number | undefined {
  const nextEntry = Progress_getNextEntry(progress, entry, mode, false);
  if (nextEntry != null) {
    let index = progress.entries.findIndex((e) => e.id != null && e.id === nextEntry.id);
    if (index === -1) {
      index = progress.entries.findIndex((e) => e === nextEntry);
    }
    return index === -1 ? undefined : index;
  }
  return undefined;
}

export function Progress_updateTimer(
  effects: INativeEffect[],
  progress: IHistoryRecord,
  program: IProgram | undefined,
  newTimer: number,
  timerSince: number,
  liveActivityEntryIndex: number | undefined,
  liveActivitySetIndex: number | undefined,
  skipLiveActivityUpdate: boolean,
  settings: ISettings,
  subscription: ISubscription | undefined
): IHistoryRecord {
  const timerForPush = newTimer - Math.round((Date.now() - timerSince) / 1000);
  if (timerForPush > 0) {
    const newProgress = Progress_startTimer(
      effects,
      progress,
      progress.timerSince || Date.now(),
      progress.timerMode || "workout",
      progress.timerEntryIndex || 0,
      progress.timerSetIndex || 0,
      settings,
      subscription,
      newTimer,
      true
    );
    if (!skipLiveActivityUpdate) {
      LiveActivityManager_updateProgressLiveActivity(
        effects,
        program,
        progress,
        settings,
        subscription,
        liveActivityEntryIndex,
        liveActivitySetIndex,
        newTimer,
        progress.timerSince || Date.now()
      );
    }
    return newProgress;
  } else {
    effects.push({ type: "stopTimer" });
    const newProgress = {
      ...progress,
      timer: Math.max(0, newTimer),
      ui: {
        ...progress.ui,
        nativeNotificationScheduled: undefined,
      },
    };
    if (!skipLiveActivityUpdate) {
      LiveActivityManager_updateProgressLiveActivity(
        effects,
        program,
        progress,
        settings,
        subscription,
        liveActivityEntryIndex,
        liveActivitySetIndex,
        Math.max(0, newTimer),
        progress.timerSince || Date.now()
      );
    }
    return newProgress;
  }
}

export function Progress_maybeApplySuperset(
  progress: IHistoryRecord,
  entryIndex: number,
  mode: "workout" | "warmup"
): IHistoryRecord {
  if (!Progress_isCurrent(progress)) {
    return progress;
  }
  const entry = progress.entries[entryIndex];
  const nextEntryIndex = Progress_getNextEntryIndex(progress, entry, mode);
  if (nextEntryIndex != null) {
    return { ...progress, currentEntryIndex: nextEntryIndex };
  }
  return progress;
}

export function Progress_stopTimer(effects: INativeEffect[], progress: IHistoryRecord): IHistoryRecord {
  effects.push({ type: "stopTimer" });
  return Progress_stopTimerPure(progress);
}

export function Progress_stopTimerPure(progress: IHistoryRecord): IHistoryRecord {
  return {
    ...progress,
    timerSince: undefined,
    timerMode: undefined,
    timer: undefined,
    timerSetIndex: undefined,
    timerEntryIndex: undefined,
  };
}

export function Progress_setTimerValue(progress: IHistoryRecord, newTimer: number): IHistoryRecord {
  if (progress.timerSince == null) {
    return progress;
  }
  return {
    ...progress,
    timer: Math.max(0, newTimer),
  };
}

export function Progress_findEntryByExercise(
  progress: IHistoryRecord,
  exerciseType: IExerciseType
): IHistoryEntry | undefined {
  return progress.entries.find((entry) => entry.exercise === exerciseType);
}

export function Progress_isFullyEmptySet(progress: IHistoryRecord): boolean {
  return progress.entries.every((entry) => Reps_isEmpty(entry.sets));
}

export function Progress_isFullyEmptyOrFinishedSet(progress: IHistoryRecord): boolean {
  return progress.entries.every((entry) => Progress_isEmptyOrFinishedSet(entry));
}

export function Progress_isEmptyOrFinishedSet(entry: IHistoryEntry): boolean {
  return Reps_isEmptyOrFinished(entry.sets);
}

export function Progress_hasLastUnfinishedSet(entry: IHistoryEntry): boolean {
  return entry.sets.filter((s) => !s.isCompleted).length === 1;
}

export function Progress_isChanged(aProgress?: IHistoryRecord, bProgress?: IHistoryRecord): boolean {
  if (aProgress != null && bProgress == null) {
    return true;
  } else if (aProgress == null && bProgress != null) {
    return true;
  } else if (aProgress == null && bProgress == null) {
    return false;
  } else {
    const changed = !ObjectUtils_isEqual(aProgress!, bProgress!);
    return changed;
  }
}

export function Progress_showUpdateDate(progress: IHistoryRecord, date: string, time: number): IHistoryRecord {
  return {
    ...progress,
    ui: {
      ...progress.ui,
      dateModal: { date, time },
    },
  };
}

// Shared with the program grid: a superset is the same grouping whether you are reading a program or
// performing it, so it gets the same color in both.
export const Progress_supersetColors = ["red", "blue", "green", "purple"];

export function Progress_getColorToSupersetGroup(
  progress: Pick<IHistoryRecord, "entries">
): Partial<Record<string, IHistoryEntry[]>> {
  const groups = Progress_getSupersetGroups(progress.entries);
  let index = 0;
  return ObjectUtils_entriesNonnull(groups).reduce<Partial<Record<string, IHistoryEntry[]>>>((memo, [, group]) => {
    const color = Progress_supersetColors[index % Progress_supersetColors.length];
    memo[color] = group;
    index += 1;
    return memo;
  }, {});
}

export function Progress_getSupersetToColor(entries: IHistoryEntry[]): Partial<Record<string, string>> {
  const groups = Progress_getSupersetGroups(entries);
  let index = 0;
  return ObjectUtils_entriesNonnull(groups).reduce<Partial<Record<string, string>>>((memo, [superset, group]) => {
    const color = Progress_supersetColors[index % Progress_supersetColors.length];
    // Keep color assignment in lockstep with Progress_getColorToSupersetGroup (which advances the
    // index for every group), but a lone leftover entry shouldn't get a pairing line.
    if (group.length > 1) {
      memo[superset] = color;
    }
    index += 1;
    return memo;
  }, {});
}

export function Progress_getSupersetGroups(entries: IHistoryEntry[]): Partial<Record<string, IHistoryEntry[]>> {
  const groups: Partial<Record<string, IHistoryEntry[]>> = {};
  for (const entry of entries) {
    if (entry.superset != null) {
      if (!groups[entry.superset]) {
        groups[entry.superset] = [];
      }
      groups[entry.superset]!.push(entry);
    }
  }
  return groups;
}

export function Progress_stop(
  progresses: Record<number, IHistoryRecord | undefined>,
  id: number
): Record<number, IHistoryRecord | undefined> {
  return ObjectUtils_keys(progresses).reduce<Record<number, IHistoryRecord | undefined>>((memo, k) => {
    const p = progresses[k];
    if (p != null && p.id !== id) {
      memo[k] = p;
    }
    return memo;
  }, {});
}

export function Progress_changeDate(progress: IHistoryRecord, dateStr?: string, time?: number): IHistoryRecord {
  let startTime = progress.startTime;
  const startTimeDate = new Date(startTime);
  const date = dateStr != null ? DateUtils_fromYYYYMMDD(dateStr) : undefined;
  if (date != null) {
    startTime = new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate(),
      startTimeDate.getHours(),
      startTimeDate.getMinutes(),
      startTimeDate.getSeconds()
    ).getTime();
  }
  const endTime = time != null ? startTime + time : startTime + History_workoutTime(progress);
  return {
    ...progress,
    ...(dateStr != null ? { date: DateUtils_fromYYYYMMDDStr(dateStr) } : {}),
    startTime,
    intervals: [[startTime, endTime]],
    endTime,
    ui: {
      ...progress.ui,
      dateModal: undefined,
    },
  };
}

export function Progress_getProgressId(state: Pick<IState, "progress">): number {
  const editIds = Object.keys((state as IState).progress)
    .map(Number)
    .filter(Boolean);
  return editIds.length > 0 ? editIds[0] : 0;
}

export function Progress_lbProgress(progressId?: number): LensBuilder<IState, IHistoryRecord, {}, undefined> {
  if (progressId == null || progressId === 0) {
    return lb<IState>().p("storage").pi("progress").i(0);
  } else {
    return lb<IState>().pi("progress").pi(progressId);
  }
}

export function Progress_getCurrentProgress(state: Pick<IState, "storage">): IHistoryRecord | undefined {
  return state.storage.progress?.[0];
}

export function Progress_getProgress(state: Pick<IState, "progress" | "storage">): IHistoryRecord | undefined {
  const progressId = Progress_getProgressId(state);
  return Progress_getProgressById(state, progressId);
}

export function Progress_getProgressById(
  state: Pick<IState, "progress" | "storage">,
  id: number
): IHistoryRecord | undefined {
  if (id === 0) {
    return state.storage.progress?.[0];
  } else {
    return (state as IState).progress[id];
  }
}

export function Progress_setProgress(state: IState, progress: IHistoryRecord): IState {
  if (progress.id === 0) {
    return lf(state).p("storage").p("progress").set([progress]);
  } else {
    return lf(state).pi("progress").p(progress.id).set(progress);
  }
}

export function Progress_runUpdateScriptForEntry(
  entry: IHistoryEntry,
  dayData: IDayData,
  programExercise: IPlannerProgramExercise,
  otherStates: IByTag<IProgramState>,
  setIndex: number,
  settings: ISettings,
  stats: IStats,
  startTime: number,
  baselineEntry?: IHistoryEntry
): IHistoryEntry {
  const result = runUpdateScript(entry, dayData, programExercise, otherStates, setIndex, settings, stats, startTime);
  if (setIndex !== -1 || result.entry.changed) {
    return result.entry;
  }
  return WarmupScheme_reconcile(
    baselineEntry ?? entry,
    result.entry,
    PlannerProgramExercise_warmups(programExercise),
    settings,
    result.didWriteWarmups
  );
}

function runUpdateScript(
  entry: IHistoryEntry,
  dayData: IDayData,
  programExercise: IPlannerProgramExercise,
  otherStates: IByTag<IProgramState>,
  setIndex: number,
  settings: ISettings,
  stats: IStats,
  startTime: number
): { entry: IHistoryEntry; didWriteWarmups: boolean } {
  if (setIndex !== -1 && !entry?.sets[setIndex]?.isCompleted) {
    return { entry, didWriteWarmups: false };
  }
  const script = PlannerProgramExercise_getUpdateScript(programExercise);
  if (!script) {
    return { entry, didWriteWarmups: false };
  }
  const exercise = programExercise.exerciseType;
  const state = ObjectUtils_clone(PlannerProgramExercise_getState(programExercise));
  const setVariationIndex = PlannerProgramExercise_currentEvaluatedSetVariationIndex(programExercise);
  const descriptionIndex = PlannerProgramExercise_currentDescriptionIndex(programExercise);
  const exerciseVariationIndex = PlannerProgramExercise_currentExerciseVariationIndex(programExercise);
  const bindings = Progress_createScriptBindings(
    dayData,
    entry,
    settings,
    programExercise.evaluatedSetVariations[setVariationIndex]?.sets.length ?? 0,
    Stats_getCurrentMovingAverageBodyweight(stats, settings),
    setIndex + 1,
    setVariationIndex,
    descriptionIndex,
    exerciseVariationIndex,
    programExercise.label
  );
  const fnContext: IScriptFnContext = {
    exerciseType: exercise,
    ...Progress_scriptExerciseContext(entry, programExercise),
    unit: settings.units,
    prints: [],
    random: LiftoscriptRandom_init(
      LiftoscriptRandom_seed(startTime, programExercise.key, { kind: "update", setIndex })
    ),
  };
  const runner = new ScriptRunner(
    script,
    state,
    ObjectUtils_clone(otherStates),
    { kind: "progress", mode: "update", bindings, fns: Progress_createScriptFunctions(settings) },
    settings.units,
    fnContext
  );
  runner.execute();
  const didWriteWarmups = runner.didWriteWarmups;
  const { updatePrints, ...newEntry } = Progress_applyBindings(entry, bindings, settings, didWriteWarmups);
  const { status } = bindings;
  const sets =
    status != null
      ? newEntry.sets.map((set, i) => (i === setIndex ? SetStatus_override(set, status) : set))
      : newEntry.sets;
  return {
    entry: { ...newEntry, sets, state: { ...newEntry.state, ...state }, updatePrintLines: fnContext.prints },
    didWriteWarmups,
  };
}

export function Progress_runInitialUpdateScripts(
  aProgress: IHistoryRecord,
  programExerciseIds: string[] | undefined,
  day: number,
  program: IEvaluatedProgram,
  settings: ISettings,
  stats: IStats,
  baseline?: IHistoryRecord
): IHistoryRecord {
  const programDay = Program_getProgramDay(program, day);
  if (!programDay) {
    return aProgress;
  }
  const dayExercises = Program_getProgramDayUsedExercises(programDay);
  const programExercises = programExerciseIds
    ? CollectionUtils_compact(programExerciseIds.map((id) => dayExercises.find((e) => e.key === id)))
    : dayExercises;

  return {
    ...aProgress,
    entries: aProgress.entries.map((entry) => {
      const programExercise =
        entry.programExerciseId != null ? programExercises.find((e) => e.key === entry.programExerciseId) : undefined;
      if (!programExercise) {
        return entry;
      }
      try {
        return Progress_runUpdateScriptForEntry(
          entry,
          Progress_getDayData(aProgress),
          programExercise,
          program.states,
          -1,
          settings,
          stats,
          aProgress.startTime,
          baseline?.entries.find((e) => e.programExerciseId === entry.programExerciseId)
        );
      } catch (error) {
        const e = error as Error;
        console.error(e);
        Dialog_alert(`Error during executing 'update: custom()' script for ${programExercise.fullName}: ${e.message}`);
        return entry;
      }
    }),
  };
}

export function Progress_runUpdateScript(
  aProgress: IHistoryRecord,
  programExercise: IPlannerProgramExercise,
  otherStates: IByTag<IProgramState>,
  entryIndex: number,
  setIndex: number,
  mode: IProgressMode,
  settings: ISettings,
  stats: IStats,
  onError?: IScriptErrorHandler
): IHistoryRecord {
  if (mode === "warmup") {
    return aProgress;
  }
  const entry = aProgress.entries[entryIndex];
  let newEntry: IHistoryEntry;
  try {
    newEntry = Progress_runUpdateScriptForEntry(
      entry,
      Progress_getDayData(aProgress),
      programExercise,
      otherStates,
      setIndex,
      settings,
      stats,
      aProgress.startTime
    );
  } catch (error) {
    const e = error as Error;
    console.error(e);
    const message = `Error during executing 'update: custom()' script for ${programExercise.fullName}: ${e.message}`;
    if (onError) {
      onError(message);
    } else {
      Dialog_alert(message);
    }
    newEntry = entry;
  }
  const progress = lf(aProgress).p("entries").i(entryIndex).set(newEntry);
  return progress;
}

function warmupSetsFromBindings(
  oldEntry: IHistoryEntry,
  firstWorkingWeight: IWeight | undefined,
  bindings: IScriptBindings,
  settings: ISettings
): ISet[] {
  const unit = Equipment_getUnitOrDefaultForExerciseType(settings, oldEntry.exercise);
  const isUnilateral = Exercise_getIsUnilateral(oldEntry.exercise, settings);
  const sets: ISet[] = [];
  for (let index = 0; index < bindings.numberOfWarmupSets; index += 1) {
    const old = oldEntry.warmupSets[index];
    if (old?.isCompleted) {
      sets.push(old);
      continue;
    }
    const originalWeight = bindings.warmupWeights[index];
    const timer = bindings.warmupTimers[index];
    sets.push({
      ...(old ?? { vtype: "set", id: UidFactory_generateUid(6), isUnilateral, isCompleted: false }),
      index,
      reps: bindings.warmupReps[index],
      originalWeight,
      weight:
        originalWeight != null
          ? Weight_roundWarmup(originalWeight, settings, unit, oldEntry.exercise, firstWorkingWeight)
          : undefined,
      timer: timer != null && timer >= 0 ? timer : undefined,
    });
  }
  return sets;
}

export function Progress_applyBindings(
  oldEntry: IHistoryEntry,
  bindings: IScriptBindings,
  settings: ISettings,
  didWriteWarmups: boolean = false
): IHistoryEntry {
  const keys = [
    "RPE",
    "minReps",
    "reps",
    "weights",
    "amraps",
    "logrpes",
    "timers",
    "setTime",
    "originalWeights",
    "askweights",
  ] as const;
  // Deep-clone ONLY `sets` (the part the loop below mutates) and shallow-spread the rest of the entry,
  // so `exercise`/`warmupSets` keep their reference. The previous whole-entry ObjectUtils_clone gave
  // entry.exercise a value-identical NEW reference on every set completion, which defeated the
  // O(per-exercise-history) memos in the graph/history workout cards downstream.
  const lastCompletedIndex = CollectionUtils_findIndexReverse(bindings.completedReps, (r) => r != null) + 1;
  const entry: IHistoryEntry = {
    ...oldEntry,
    sets: ObjectUtils_clone(oldEntry.sets.slice(0, Math.max(lastCompletedIndex, bindings.numberOfSets, 0))),
  };
  for (const key of keys) {
    for (let i = 0; i < bindings[key].length; i += 1) {
      if (entry.sets[i] == null) {
        entry.sets[i] = {
          vtype: "set",
          id: UidFactory_generateUid(6),
          index: i,
          isUnilateral: Exercise_getIsUnilateral(entry.exercise, settings),
          reps: 0,
          weight: Weight_build(0, "lb"),
          originalWeight: Weight_build(0, "lb"),
          askWeight: false,
          isCompleted: false,
        };
      }
      if (LiftoscriptSetWrites_canWrite(key, !!entry.sets[i].isCompleted, i + 1, bindings.setIndex)) {
        if (key === "RPE") {
          const value = bindings.RPE[i];
          entry.sets[i].rpe = value !== 0 ? value : undefined;
        } else if (key === "reps") {
          const value = bindings.reps[i];
          entry.sets[i].reps = value;
        } else if (key === "minReps") {
          const value = bindings.minReps[i];
          entry.sets[i].minReps = value !== 0 ? value : undefined;
        } else if (key === "weights") {
          const value = bindings.weights[i];
          entry.sets[i].weight = value;
        } else if (key === "originalWeights") {
          const value = bindings.originalWeights[i];
          entry.sets[i].originalWeight = value;
        } else if (key === "amraps") {
          const value = bindings.amraps[i];
          entry.sets[i].isAmrap = !!value;
        } else if (key === "logrpes") {
          const value = bindings.logrpes[i];
          entry.sets[i].logRpe = !!value;
        } else if (key === "askweights") {
          const value = bindings.askweights[i];
          entry.sets[i].askWeight = !!value;
        } else if (key === "timers") {
          const value = bindings.timers[i];
          entry.sets[i].timer = value != null && value >= 0 ? value : undefined;
        } else if (key === "setTime") {
          const value = bindings.setTime[i];
          entry.sets[i].setTimer = value != null && value >= 0 ? value : undefined;
        }
      }
    }
  }
  if (didWriteWarmups) {
    entry.warmupSets = warmupSetsFromBindings(oldEntry, entry.sets[0]?.weight, bindings, settings);
  }
  return entry;
}

export function Progress_completeAmrapSet(
  progress: IHistoryRecord,
  entryIndex: number,
  setIndex: number,
  settings: ISettings
): IHistoryRecord {
  const entry = progress.entries[entryIndex];
  const isUnilateral = Exercise_getIsUnilateral(entry.exercise, settings);
  return lf(progress)
    .p("entries")
    .i(entryIndex)
    .p("sets")
    .i(setIndex)
    .modify((progressSet) => {
      return {
        ...progressSet,
        statusOverride: undefined,
        timestamp: !progressSet.isCompleted ? Date.now() : progressSet.timestamp,
        completedRepsLeft: isUnilateral ? (progressSet.completedRepsLeft ?? progressSet.reps) : undefined,
        completedReps: progressSet.completedReps ?? progressSet.reps,
        completedWeight: progressSet.completedWeight ?? progressSet.weight,
        isCompleted: !progressSet.isCompleted,
      };
    });
}

export function Progress_shouldShowAmrapModal(
  entry: IHistoryEntry,
  setIndex: number,
  mode: IProgressMode,
  hasUserPromptedVars: boolean,
  settings: ISettings
): boolean {
  const set = mode === "warmup" ? entry.warmupSets[setIndex] : entry.sets[setIndex];
  const shouldLogRpe = !!set?.logRpe;
  const shouldPromptUserVars = hasUserPromptedVars && Progress_hasLastUnfinishedSet(entry);
  const isUnilateral = Exercise_getIsUnilateral(entry.exercise, settings);
  const isAmrap =
    (set?.completedReps == null || (isUnilateral && set?.completedRepsLeft == null)) &&
    (!!set?.isAmrap || set.reps == null);
  const shouldAskWeight = set?.completedWeight == null && (!!set?.askWeight || set.weight == null);
  return !set.isCompleted && (shouldLogRpe || shouldPromptUserVars || isAmrap || shouldAskWeight);
}

export function Progress_completeSet(
  progress: IHistoryRecord,
  entryIndex: number,
  setIndex: number,
  mode: IProgressMode,
  hasUserPromptedVars: boolean,
  settings: ISettings,
  isPlayground?: boolean
): IHistoryRecord {
  const entry = progress.entries[entryIndex];
  const set = mode === "warmup" ? entry.warmupSets[setIndex] : entry.sets[setIndex];
  const setTimerModal = Progress_getActiveSetTimer(progress);
  const hasOpenSetTimer =
    setTimerModal != null && setTimerModal.entryIndex === entryIndex && setTimerModal.setIndex === setIndex;
  // The first "complete" on a timed set starts its clock (opens the set-timer modal) instead of
  // completing it — the actual completion happens on the second signal (Stop & record), mirroring
  // how the AMRAP modal defers completion. See Progress_completeSetAction for the recording step.
  if (mode === "workout" && set?.setTimer != null && !set.isCompleted && !hasOpenSetTimer) {
    const now = Date.now();
    const opened = TimedSet_open(progress, entryIndex, setIndex, settings, {
      getReadySeconds: isPlayground ? 0 : (settings.timers.getReady ?? 0),
      startedAt: now,
      nonce: now,
    });
    if (opened != null) {
      return { ...progress, setTimer: undefined, setTimerGetReady: undefined, ...opened };
    }
  }
  const shouldLogRpe = !!set?.logRpe;
  const shouldPromptUserVars = hasUserPromptedVars && Progress_hasLastUnfinishedSet(entry);
  const isUnilateral = Exercise_getIsUnilateral(entry.exercise, settings);
  const isAmrap =
    (set?.completedReps == null || (isUnilateral && set?.completedRepsLeft == null)) &&
    (!!set?.isAmrap || set.reps == null);
  const shouldAskWeight = set?.completedWeight == null && (!!set?.askWeight || set.weight == null);
  if (mode === "warmup") {
    return lf(progress)
      .p("entries")
      .i(entryIndex)
      .p("warmupSets")
      .i(setIndex)
      .modify((progressSet) => {
        return {
          ...progressSet,
          timestamp: !progressSet.isCompleted ? Date.now() : progressSet.timestamp,
          completedRepsLeft: isUnilateral ? (progressSet.completedRepsLeft ?? progressSet.reps) : undefined,
          completedReps: progressSet.completedReps ?? progressSet.reps,
          completedWeight: progressSet.completedWeight ?? progressSet.weight,
          isCompleted: !progressSet.isCompleted,
        };
      });
  } else if (Progress_shouldShowAmrapModal(entry, setIndex, mode, hasUserPromptedVars, settings)) {
    return {
      ...progress,
      amrapModal: {
        entryIndex,
        setIndex,
        nonce: Date.now(),
        logRpe: shouldLogRpe,
        userVars: shouldPromptUserVars,
        isAmrap: isAmrap,
        askWeight: shouldAskWeight,
      },
    };
  } else {
    return Progress_completeAmrapSet(progress, entryIndex, setIndex, settings);
  }
}

export function Progress_getFirstIncompleteWorkoutSet(
  progress: IHistoryRecord,
  after?: { entryIndex: number; setIndex: number }
): { entryIndex: number; setIndex: number } | undefined {
  const startEntry = after?.entryIndex ?? 0;
  for (let entryIndex = startEntry; entryIndex < progress.entries.length; entryIndex += 1) {
    const sets = progress.entries[entryIndex].sets;
    const startSet = after != null && entryIndex === after.entryIndex ? after.setIndex + 1 : 0;
    for (let setIndex = startSet; setIndex < sets.length; setIndex += 1) {
      if (!sets[setIndex].isCompleted) {
        return { entryIndex, setIndex };
      }
    }
  }
  return undefined;
}

export type IActiveSetTimer =
  | {
      phase: "getReady";
      entryIndex: number;
      setIndex: number;
      setId: string;
      id: string;
      side: ITimedSetSide;
      startedAt: number;
      getReady: number;
      nonce?: number;
    }
  | {
      phase: "work";
      entryIndex: number;
      setIndex: number;
      setId: string;
      id: string;
      side: ITimedSetSide;
      startedAt: number;
      nonce?: number;
      keepTiming?: boolean;
    };

// A watch on a cached bundle writes a phase with no setId, at the same storage version, so the migration
// never reaches it — such a phase falls back to indices rather than being rejected as unresolvable.
export function Progress_resolveTimedSetPhase(
  progress: IHistoryRecord,
  phase: { entryIndex: number; setIndex: number; setId?: string } | undefined
): ISet | undefined {
  if (phase == null) {
    return undefined;
  }
  const set = progress.entries[phase.entryIndex]?.sets[phase.setIndex];
  if (set == null) {
    return undefined;
  }
  return phase.setId == null || set.id === phase.setId ? set : undefined;
}

// `setTimer` wins when both fields are set: version merging is field-by-field, so a merge can legally
// produce both, and preferring the later phase is the correct recovery.
export function Progress_getActiveSetTimer(progress: IHistoryRecord): IActiveSetTimer | undefined {
  const stm = progress.setTimer;
  if (stm != null && Progress_resolveTimedSetPhase(progress, stm) != null) {
    return { phase: "work", ...stm, side: stm.side ?? "bilateral" };
  }
  const getReady = progress.setTimerGetReady;
  if (getReady != null && Progress_resolveTimedSetPhase(progress, getReady) != null) {
    return { phase: "getReady", ...getReady, side: getReady.side ?? "bilateral" };
  }
  return undefined;
}

export function Progress_startSetTimerWork(progress: IHistoryRecord, startedAt: number): IHistoryRecord {
  const getReady = progress.setTimerGetReady;
  // The setTimer != null half is not redundant: a merge can leave both fields set, and a stale "Start now"
  // must not restart a running clock or retarget it at the countdown's set.
  if (getReady == null || progress.setTimer != null) {
    return progress;
  }
  return {
    ...progress,
    setTimerGetReady: undefined,
    setTimer: {
      entryIndex: getReady.entryIndex,
      setIndex: getReady.setIndex,
      setId: getReady.setId,
      id: getReady.id,
      side: getReady.side,
      startedAt,
      // Reusing the nonce is what stops the presenter re-navigating on the flip.
      nonce: getReady.nonce,
    },
  };
}

// Conditions must mirror the auto-advance branch of Progress_isSetTimerCheckDue, or the cue fires for a
// rest that never rolls into a work window.
export function Progress_getNextTimedSet(
  progress: IHistoryRecord
): { entryIndex: number; setIndex: number } | undefined {
  // The "next" set for an auto/EMOM advance is the set right after the one the timer belongs to — NOT the
  // globally-first incomplete set. Users don't work exercises strictly top-to-bottom, so an earlier untimed
  // exercise left incomplete would otherwise be picked as "next", have no setTimer, and silently stop the chain.
  const current =
    progress.setTimer != null
      ? { entryIndex: progress.setTimer.entryIndex, setIndex: progress.setTimer.setIndex }
      : progress.timerEntryIndex != null && progress.timerSetIndex != null
        ? { entryIndex: progress.timerEntryIndex, setIndex: progress.timerSetIndex }
        : undefined;
  // In a superset the next timed set is the next group member's incomplete set (Crunch → Hollow → Crunch …),
  // not the current exercise's own next set — otherwise the auto-advance opens a set for the exercise the
  // clock just left instead of the one now shown. Fall back to raw order once the group is exhausted.
  const next =
    (current != null ? Progress_getNextTimedSetInSuperset(progress, current) : undefined) ??
    Progress_getFirstIncompleteWorkoutSet(progress, current);
  if (next == null) {
    return undefined;
  }
  const set = progress.entries[next.entryIndex]?.sets[next.setIndex];
  return set?.setTimer != null ? next : undefined;
}

function Progress_getNextTimedSetInSuperset(
  progress: IHistoryRecord,
  current: { entryIndex: number; setIndex: number }
): { entryIndex: number; setIndex: number } | undefined {
  const entry = progress.entries[current.entryIndex];
  if (entry?.superset == null) {
    return undefined;
  }
  // Reuse the same superset resolver the pager uses (Progress_maybeApplySuperset), so the auto-advance
  // opens a set for the very exercise now shown. It skips finished group members and returns undefined
  // once the group is exhausted, letting the caller fall back to raw order for any later timed exercise.
  const nextEntry = Progress_getNextEntry(progress, entry, "workout", false);
  if (nextEntry == null || nextEntry.id === entry.id) {
    return undefined;
  }
  const entryIndex = progress.entries.findIndex((e) => e.id === nextEntry.id);
  const setIndex = nextEntry.sets.findIndex((s) => !s.isCompleted);
  if (entryIndex < 0 || setIndex < 0) {
    return undefined;
  }
  return { entryIndex, setIndex };
}

// Moves the set-timer banner to the next timed set (or closes it if there's none) and clears any rest
// timer. `freshNonce` controls whether the workout screen re-opens the banner: keep the nonce for an
// in-place advance (EMOM, banner already open), use a fresh one after rest (banner was closed).
// An `auto` set's countdown comes OUT of its rest rather than being added in front of it, so the circuit's
// cadence is unchanged: `45s|15s auto` with a 5s countdown rests 10s, then counts down 5. Clamping to the
// rest is what makes a zero-rest EMOM produce no countdown at all.
export function Progress_getAutoGetReadySeconds(set: ISet | undefined, settings: ISettings): number {
  if (!set?.auto) {
    return 0;
  }
  return Math.min(settings.timers.getReady ?? 0, set.timer ?? 0);
}

// `startedAt` is when the previous phase actually ended, not when we noticed. Reading the clock here
// instead would hand a late reconcile a full fresh countdown and stretch the circuit past its cadence.
export function Progress_advanceTimedSet(
  effects: INativeEffect[],
  progress: IHistoryRecord,
  settings: ISettings,
  freshNonce: boolean,
  getReadySeconds: number = 0,
  startedAt?: number
): IHistoryRecord {
  const phaseStartedAt = startedAt ?? Date.now();
  const next = Progress_getNextTimedSet(progress);
  const prevNonce = progress.setTimer?.nonce;
  // Advancing ends the current (auto) rest — cancel its pending "rest is over" notification so it doesn't
  // fire during the next set's clock.
  if (progress.timerSince != null) {
    effects.push({ type: "stopTimer" });
  }
  // Follow the clock to the next set's exercise so the shown exercise tracks the active set (EMOM/Tabata can
  // roll into a different exercise). currentEntryIndex syncs, so every client's view moves with it.
  const nextEntryIndex = next != null ? next.entryIndex : progress.currentEntryIndex;
  const entryChanged = nextEntryIndex !== (progress.currentEntryIndex ?? 0);
  const opened =
    next != null
      ? TimedSet_open(progress, next.entryIndex, next.setIndex, settings, {
          getReadySeconds,
          startedAt: phaseStartedAt,
          nonce: freshNonce ? Date.now() : prevNonce,
        })
      : undefined;
  return {
    ...progress,
    timerSince: undefined,
    timer: undefined,
    timerMode: undefined,
    timerEntryIndex: undefined,
    timerSetIndex: undefined,
    setTimer: undefined,
    setTimerGetReady: undefined,
    ...opened,
    currentEntryIndex: nextEntryIndex,
    // The pager scrolls on a forceUpdateEntryIndex flip, not on currentEntryIndex alone (so swipes aren't
    // fought). Flip it when an auto-advance crosses into another exercise so the pager scrolls to follow.
    ui: entryChanged ? { ...progress.ui, forceUpdateEntryIndex: !progress.ui?.forceUpdateEntryIndex } : progress.ui,
  };
}

export function Progress_handOffToOtherSide(
  progress: IHistoryRecord,
  entryIndex: number,
  setIndex: number,
  settings: ISettings,
  endedAt: number,
  nonce?: number,
  isPlayground?: boolean
): IHistoryRecord {
  const set = progress.entries[entryIndex]?.sets[setIndex];
  if (set == null) {
    return progress;
  }
  const opened = TimedSet_open(progress, entryIndex, setIndex, settings, {
    getReadySeconds: isPlayground ? 0 : (settings.timers.getReady ?? 0),
    startedAt: set.auto ? endedAt : Date.now(),
    nonce,
  });
  if (opened == null) {
    return progress;
  }
  return { ...progress, setTimer: undefined, setTimerGetReady: undefined, ...opened };
}

// The single place that decides what happens after a timed set is recorded+completed from its clock.
export function Progress_proceedAfterTimedSet(
  effects: INativeEffect[],
  progress: IHistoryRecord,
  entryIndex: number,
  setIndex: number,
  settings: ISettings,
  subscription: ISubscription | undefined,
  isPlayground?: boolean
): IHistoryRecord {
  // AMRAP took over (set isn't completed yet). Keep the set-timer modal open so the amrap modal stacks
  // cleanly on top of it — clearing it here would race the amrap push and pop the wrong screen. The
  // set-timer modal is closed (and rest started) when amrap resolves; see Progress_changeAmrapAction.
  if (progress.amrapModal != null) {
    return progress;
  }
  // The playground has no rest timers (like normal-set completion, see below) and doesn't run circuits in real
  // time — just close the banner. No rest, no EMOM/auto advance; the user taps the next set to continue.
  if (isPlayground) {
    return { ...progress, setTimer: undefined };
  }
  const set = progress.entries[entryIndex]?.sets[setIndex];
  // "Log & keep timing" records a set early but leaves its clock running to the target, so the recorded
  // duration and the clock's end are different moments. Rest, the next EMOM window and any countdown all
  // start from the clock's end, so a late reconcile resumes the cadence instead of restarting it.
  const clockStartedAt = progress.setTimer?.startedAt;
  const reachedTarget =
    clockStartedAt != null &&
    set?.setTimer != null &&
    !set.isOverflowSetTimer &&
    Date.now() - clockStartedAt >= set.setTimer * 1000;
  const endedOffsetSeconds = reachedTarget ? set?.setTimer : set?.completedSetTimer;
  const timedSetEndedAt =
    clockStartedAt != null && endedOffsetSeconds != null ? clockStartedAt + endedOffsetSeconds * 1000 : Date.now();
  // EMOM-style: auto with no rest rolls straight into the next timed set in the same banner.
  if (set?.auto && (set.timer ?? 0) === 0) {
    return Progress_advanceTimedSet(effects, progress, settings, false, 0, timedSetEndedAt);
  }
  const autoGetReady = Progress_getAutoGetReadySeconds(set, settings);
  // The countdown eats the whole rest (rest <= getReady), so there is no rest left to run - go straight into
  // it, otherwise Progress_startTimer would clear the timer for a 0s rest and nothing would reopen the clock.
  if (autoGetReady > 0 && (set?.timer ?? 0) - autoGetReady <= 0) {
    return Progress_advanceTimedSet(effects, progress, settings, true, autoGetReady, timedSetEndedAt);
  }
  let newProgress: IHistoryRecord = { ...progress, setTimer: undefined, setTimerGetReady: undefined };
  if (set?.isCompleted && set.setTimer != null) {
    // Shortened by the countdown, so the existing "rest is over" push lands at the moment the countdown
    // opens rather than at the moment work starts.
    const restTimer = autoGetReady > 0 ? (set.timer ?? 0) - autoGetReady : undefined;
    newProgress = Progress_startTimer(
      effects,
      newProgress,
      timedSetEndedAt,
      "workout",
      entryIndex,
      setIndex,
      settings,
      subscription,
      restTimer
    );
  }
  return newProgress;
}

// Discard the set timer banner without recording. If the set was already logged (via "Log & keep"),
// start its deferred rest.
export function Progress_closeTimedSet(
  effects: INativeEffect[],
  progress: IHistoryRecord,
  settings: ISettings,
  subscription: ISubscription | undefined,
  isPlayground?: boolean
): IHistoryRecord {
  const stm = progress.setTimer;
  // Without the countdown branch a dismissal during it strands the field, and the banner reopens.
  if (stm == null) {
    return progress.setTimerGetReady != null ? { ...progress, setTimerGetReady: undefined } : progress;
  }
  let newProgress: IHistoryRecord = { ...progress, setTimer: undefined, setTimerGetReady: undefined };
  const set = newProgress.entries[stm.entryIndex]?.sets[stm.setIndex];
  // The playground has no rest timers, so discarding a "Log & keep timing" set just closes the banner.
  if (!isPlayground && set?.isCompleted && set.setTimer != null && newProgress.amrapModal == null) {
    newProgress = Progress_startTimer(
      effects,
      newProgress,
      Date.now(),
      "workout",
      stm.entryIndex,
      stm.setIndex,
      settings,
      subscription
    );
  }
  return newProgress;
}

export function Progress_reconcileTimedSet(progress: IHistoryRecord, now: number): IHistoryRecord {
  const getReady = progress.setTimerGetReady;
  if (progress.setTimer != null || getReady == null || now - getReady.startedAt < getReady.getReady * 1000) {
    return progress;
  }
  return Progress_startSetTimerWork(progress, getReady.startedAt + getReady.getReady * 1000);
}

// Cheap pure predicate (no program evaluation) telling whether Progress_checkSetTimer would do anything.
// Lets per-second pollers skip resolving program context + dispatching when nothing is due.
export function Progress_isSetTimerCheckDue(progress: IHistoryRecord, now: number): boolean {
  if (progress.amrapModal != null) {
    return false;
  }
  const getReady = progress.setTimerGetReady;
  if (progress.setTimer == null && getReady != null) {
    return now - getReady.startedAt >= getReady.getReady * 1000;
  }
  const stm = progress.setTimer;
  if (stm != null) {
    const set = progress.entries[stm.entryIndex]?.sets[stm.setIndex];
    // No !isCompleted guard: a set logged via "Log & keep timing" keeps the clock running with the modal
    // open, and must still auto-close + start rest when the clock reaches the (non-overflow) target.
    return !!(set?.setTimer != null && !set.isOverflowSetTimer && now - stm.startedAt >= set.setTimer * 1000);
  }
  if (
    progress.timer != null &&
    progress.timerSince != null &&
    progress.timerEntryIndex != null &&
    progress.timerSetIndex != null
  ) {
    const restSet = progress.entries[progress.timerEntryIndex]?.sets[progress.timerSetIndex];
    return !!(
      restSet?.auto &&
      now - progress.timerSince >= progress.timer * 1000 &&
      Progress_getNextTimedSet(progress) != null
    );
  }
  return false;
}

// Time-driven set timer transitions, safe to poll. Returns the same `progress` reference when nothing
// is due, so callers can skip dispatching. Two cases: (A) a non-overflow timed set's work timer reached
// its target → record+complete+proceed (overflow `+` sets count up past target and are stopped manually);
// (B) an `auto` set's rest expired → advance to the next timed set.
export function Progress_checkSetTimer(
  effects: INativeEffect[],
  settings: ISettings,
  stats: IStats,
  progress: IHistoryRecord,
  subscription: ISubscription | undefined,
  programExercise: IPlannerProgramExercise | undefined,
  otherStates: IByExercise<IProgramState> | undefined,
  nowArg?: number,
  isPlayground?: boolean
): IHistoryRecord {
  const now = nowArg ?? Date.now();
  if (progress.amrapModal != null) {
    return progress;
  }
  const current = Progress_reconcileTimedSet(progress, now);
  const stm = current.setTimer;
  if (stm != null) {
    const set = current.entries[stm.entryIndex]?.sets[stm.setIndex];
    // No !isCompleted guard: a "Log & keep timing" set is already completed but keeps the clock running, and
    // must still auto-close + rest at the target. completeSetAction's already-logged branch handles it.
    if (set?.setTimer != null && !set.isOverflowSetTimer && now - stm.startedAt >= set.setTimer * 1000) {
      const recordedSeconds = TimedSet_recordedFor(set, stm.side) ?? set.setTimer;
      return Progress_completeSetAction(
        effects,
        settings,
        stats,
        current,
        {
          type: "CompleteSetAction",
          entryIndex: stm.entryIndex,
          setIndex: stm.setIndex,
          mode: "workout",
          programExercise,
          otherStates,
          forceUpdateEntryIndex: false,
          isExternal: true,
          isPlayground: isPlayground ?? false,
          recordedSeconds,
        },
        subscription
      );
    }
    // `current`, not `progress`, or a promotion made above is silently discarded.
    return current;
  }
  if (
    current.timer != null &&
    current.timerSince != null &&
    current.timerEntryIndex != null &&
    current.timerSetIndex != null
  ) {
    const restSet = current.entries[current.timerEntryIndex]?.sets[current.timerSetIndex];
    if (
      restSet?.auto &&
      now - current.timerSince >= current.timer * 1000 &&
      Progress_getNextTimedSet(current) != null
    ) {
      // The rest that just ended was already shortened by the countdown, so what follows it is the countdown
      // itself, not the work clock. It starts at the rest's deadline, not now: a tick that lands late (a
      // throttled timer, a wake) must not hand out a full fresh countdown and stretch the round.
      return Progress_advanceTimedSet(
        effects,
        current,
        settings,
        true,
        Progress_getAutoGetReadySeconds(restSet, settings),
        current.timerSince + current.timer * 1000
      );
    }
  }
  return current;
}

export function Progress_getIsRpeEnabled(sets: ISet[]): boolean {
  return sets.some((set) => set.rpe != null);
}

export function Progress_getIsMinRepsEnabled(sets: ISet[]): boolean {
  return sets.some((set) => set.minReps != null);
}

export function Progress_updateAmrapRepsInExercise(progress: IHistoryRecord, value?: number): IHistoryRecord {
  if (progress.amrapModal != null) {
    const { entryIndex, setIndex } = progress.amrapModal;
    return lf(progress).p("entries").i(entryIndex).p("sets").i(setIndex).p("completedReps").set(value);
  } else {
    return progress;
  }
}

export function Progress_updateAmrapRepsLeftInExercise(progress: IHistoryRecord, value?: number): IHistoryRecord {
  if (progress.amrapModal != null) {
    const { entryIndex, setIndex } = progress.amrapModal;
    return lf(progress).p("entries").i(entryIndex).p("sets").i(setIndex).p("completedRepsLeft").set(value);
  } else {
    return progress;
  }
}

export function Progress_updateRpeInExercise(progress: IHistoryRecord, value?: number): IHistoryRecord {
  if (progress.amrapModal != null) {
    const { entryIndex, setIndex } = progress.amrapModal;
    const newValue = value != null ? Math.round(Math.min(10, Math.max(0, value)) / 0.5) * 0.5 : undefined;
    return lf(progress).p("entries").i(entryIndex).p("sets").i(setIndex).p("completedRpe").set(newValue);
  } else {
    return progress;
  }
}

export function Progress_updateWeightInExercise(progress: IHistoryRecord, value?: IWeight): IHistoryRecord {
  if (progress.amrapModal != null) {
    const { entryIndex, setIndex } = progress.amrapModal;
    return lf(progress).p("entries").i(entryIndex).p("sets").i(setIndex).p("completedWeight").set(value);
  } else {
    return progress;
  }
}

export function Progress_updateUserPromptedStateVars(
  progress: IHistoryRecord,
  programExerciseId: string,
  userPromptedStateVars: IProgramState
): IHistoryRecord {
  return {
    ...progress,
    userPromptedStateVars: {
      ...(progress.userPromptedStateVars || {}),
      [programExerciseId]: userPromptedStateVars,
    },
  };
}

export function Progress_editExerciseNotes(dispatch: IDispatch, entryIndex: number, notes: string): void {
  updateProgress(dispatch, [lb<IHistoryRecord>().p("entries").i(entryIndex).p("notes").record(notes)], "edit-notes");
}

export function Progress_addExercise(
  dispatch: IDispatch,
  settings: ISettings,
  history: IHistoryRecord[],
  progressId: number,
  exerciseType: IExerciseType,
  numberOfEntries: number
): void {
  const entry = History_createAdhocEntry(
    exerciseType,
    numberOfEntries,
    History_findLastEntryForExerciseType(history, exerciseType, progressId),
    Exercise_getIsUnilateral(exerciseType, settings),
    Equipment_getUnitOrDefaultForExerciseType(settings, exerciseType)
  );
  updateProgress(
    dispatch,
    [
      lb<IHistoryRecord>()
        .p("entries")
        .recordModify((entries) => {
          return [...entries, entry].map((e, i) => ({
            ...e,
            index: i,
          }));
        }),
      lb<IHistoryRecord>().p("currentEntryIndex").record(numberOfEntries),
    ],
    "add-exercise"
  );
}

export function Progress_isEligibleForInferredWeight(set: ISet): boolean {
  return set.originalWeight == null && set.reps != null && set.rpe != null;
}

// Which past set to read the new exercise off. Closest reps rather than the heaviest set: the e1RM
// round trip below only cancels its own error near the rep range it was estimated from, and an e1RM
// extrapolated from a 15-rep accessory is meaningless far away from 15. Warmups are not considered —
// they would drag the estimate down.
function findSwapSourceSet(
  prevEntry: IHistoryEntry | undefined,
  targetReps: number,
  formula: I1RMFormula
): ISet | undefined {
  let best: ISet | undefined;
  let bestDistance = Infinity;
  let bestOnerm: IWeight | undefined;
  for (const set of prevEntry?.sets ?? []) {
    const reps = set.completedReps ?? set.reps;
    const weight = set.completedWeight ?? set.weight;
    if (!set.isCompleted || reps == null || reps <= 0 || weight == null || weight.value <= 0) {
      continue;
    }
    const distance = Math.abs(reps - targetReps);
    const onerm = Weight_getOneRepMax(weight, reps, formula, set.completedRpe ?? set.rpe);
    if (distance < bestDistance || (distance === bestDistance && (bestOnerm == null || Weight_gt(onerm, bestOnerm)))) {
      best = set;
      bestDistance = distance;
      bestOnerm = onerm;
    }
  }
  return best;
}

// What the new exercise should weigh for this set's target, when the program's own number is an
// absolute weight and so means nothing on a different lift — 500lb of leg press is not 500lb of
// lateral raise. Answered through an e1RM, which is unreliable as an absolute number for high-rep
// accessories but fine as an intermediate, because the error cancels on the way back out: a source
// set at the same reps and RPE returns exactly its own weight, with no special case for it.
function swapDerivedWeight(
  set: ISet,
  exerciseType: IExerciseType,
  settings: ISettings,
  prevEntry: IHistoryEntry | undefined
): IWeight {
  const targetReps = set.reps ?? 1;
  const targetRpe = set.rpe ?? 10;
  const formula = Rm1Formula_fromSettings(settings);
  const source = findSwapSourceSet(prevEntry, targetReps, formula);
  const sourceWeight = source?.completedWeight ?? source?.weight;
  const sourceReps = source?.completedReps ?? source?.reps;
  if (sourceWeight == null || sourceReps == null) {
    // No history for this exercise, so fall back to its 1RM — explicit if the user set one, the
    // exercise DB's starting weight otherwise. That is already what a percentage-based set does on
    // a swap, so the no-history case behaves the same for both kinds of program.
    return Weight_evaluateWeight(Weight_rpePct(targetReps, targetRpe, formula), exerciseType, settings);
  }
  // Defaulting the source RPE to the *target's* rather than to 10 is what makes the two multipliers
  // cancel for the many programs that carry no RPE at all, so equal reps hand back the same weight.
  const sourceRpe = source?.completedRpe ?? source?.rpe ?? targetRpe;
  const ratio =
    Weight_rpeMultiplier(targetReps, targetRpe, formula) / Weight_rpeMultiplier(sourceReps, sourceRpe, formula);
  return Weight_multiply(sourceWeight, ratio);
}

// A swapped-in exercise the program already knows about brings its own authored ramp with it, even
// when the definition lives on a day the user isn't doing today. The first authored definition wins:
// the same exercise carrying different warmups on different days is rare, and `warmup: none` is
// authored too, so it is honored as an answer rather than skipped over as a missing one.
export function Progress_programWarmupsForExerciseType(
  evaluatedProgram: IEvaluatedProgram | undefined,
  exerciseType: IExerciseType,
  settings: ISettings
): IWarmupSchemeSet[] | undefined {
  for (const programExercise of evaluatedProgram ? Program_getAllProgramExercisesWithType(evaluatedProgram) : []) {
    if (Exercise_eq(programExercise.exerciseType, exerciseType)) {
      const warmups = PlannerProgramExercise_warmups(programExercise);
      if (warmups != null) {
        return warmups;
      }
    }
  }
  return undefined;
}

export function Progress_updateSetWeights(
  entry: IHistoryEntry,
  exerciseType: IExerciseType,
  settings: ISettings,
  prevEntry?: IHistoryEntry,
  programWarmups?: IWarmupSchemeSet[]
): IHistoryEntry {
  const unit = Equipment_getUnitForExerciseType(settings, exerciseType) ?? settings.units;
  const newSets = entry.sets.map((set) => {
    if (set.isCompleted) {
      return set;
    }
    if (Progress_isEligibleForInferredWeight(set) || Weight_isPct(set.originalWeight)) {
      const originalWeight =
        set.originalWeight ?? Weight_rpePct(set.reps ?? 1, set.rpe ?? 10, Rm1Formula_fromSettings(settings));
      const evaluatedWeight = Weight_evaluateWeight(originalWeight, exerciseType, settings);
      const weight = Weight_roundConvertTo(evaluatedWeight, settings, unit, exerciseType);
      return { ...set, weight };
    }
    if (set.originalWeight != null) {
      const weight = Weight_roundConvertTo(
        swapDerivedWeight(set, exerciseType, settings, prevEntry),
        settings,
        unit,
        exerciseType
      );
      // Both fields take the loadable number. The target here is one the app invented, not a program
      // value being approximated, so leaving them different would light up the rounding strikethrough
      // — and its "adjusted to match what you can load" explanation — for a weight nothing rounded.
      return { ...set, weight, originalWeight: weight };
    }
    return set;
  });
  // The old exercise's ramp is meaningless on the new one, so it is rebuilt: from whatever the
  // program authors for the new exercise if it defines it anywhere, and from that exercise's own
  // default scheme otherwise — which correctly leaves an accessory with no warmups at all.
  const hasCompletedWarmup = entry.warmupSets.some((set) => set.isCompleted);
  const warmupSets = hasCompletedWarmup
    ? entry.warmupSets
    : WarmupScheme_build(exerciseType, newSets[0]?.weight, settings, programWarmups, entry.warmupSets);
  return { ...entry, sets: newSets, warmupSets };
}

export function Progress_doesUse1RM(entry: IHistoryEntry): boolean {
  return entry.sets.some((set) => (set.originalWeight == null ? set.rpe != null : Weight_isPct(set.originalWeight)));
}

export function Progress_swapEntryExercise(
  entry: IHistoryEntry,
  exerciseType: IExerciseType,
  settings: ISettings,
  evaluatedProgram: IEvaluatedProgram | undefined,
  prevEntry: IHistoryEntry | undefined,
  shouldKeepProgramExerciseId: boolean
): IHistoryEntry {
  const programWarmups = Progress_programWarmupsForExerciseType(evaluatedProgram, exerciseType, settings);
  return {
    ...Progress_updateSetWeights(entry, exerciseType, settings, prevEntry, programWarmups),
    exercise: exerciseType,
    ...(shouldKeepProgramExerciseId ? {} : { programExerciseId: undefined }),
    changed: true,
  };
}

export function Progress_changeExercise(
  dispatch: IDispatch,
  settings: ISettings,
  history: IHistoryRecord[],
  evaluatedProgram: IEvaluatedProgram | undefined,
  progressId: number,
  exerciseType: IExerciseType,
  entryIndex: number,
  shouldKeepProgramExerciseId: boolean
): void {
  // `progressId` is the record's own id — 0 for the ongoing workout (Program_nextHistoryRecord),
  // the real id when a past workout is being edited — which is exactly what has to be excluded from
  // the history lookup, so no caller has to remember to pass it.
  const prevEntry = History_findLastEntryForExerciseType(history, exerciseType, progressId);
  updateState(
    dispatch,
    [
      Progress_lbProgress(progressId)
        .p("entries")
        .i(entryIndex)
        .recordModify((entry) =>
          Progress_swapEntryExercise(
            entry,
            exerciseType,
            settings,
            evaluatedProgram,
            prevEntry,
            shouldKeepProgramExerciseId
          )
        ),
    ],
    "Change exercise"
  );
}

// Swapping a program exercise re-keys it, and entries point at the program by key — without
// this the ongoing workout silently stops following the exercise it came from. Entries the
// user already swapped by hand (`changed`) keep their own exercise either way, so they're
// left alone. Once the ids line up the usual ApplyProgramChangesToProgress pass swaps the
// exercise and regenerates its sets.
export function Progress_remapProgramExerciseId(
  progress: IHistoryRecord,
  oldKey: string,
  newKey: string
): IHistoryRecord {
  const entries = progress.entries.map((entry) =>
    entry.programExerciseId === oldKey && !entry.changed ? { ...entry, programExerciseId: newKey } : entry
  );
  return { ...progress, entries };
}

// Every entry index stored on the record is a position in `entries`, so inserting, dropping or re-sorting
// invalidates all of them at once — a rest timer or an open AMRAP prompt would silently retarget a different
// exercise. Anything whose entry is gone is cleared rather than left pointing at whoever moved into that slot.
//
// Matched by object identity, not by `entry.id`: program entries derive the id from the exercise
// (`Progress_getEntryId`), and records from older builds did so for ad-hoc entries too, so two entries can
// share one, and a lookup would hand a timer to the wrong entry. Callers therefore have to pass through the *same* entry objects for
// everything that survived — which is what reconciling by filter/splice/sort already does.
export function Progress_reindexEntries(progress: IHistoryRecord, newEntries: IHistoryEntry[]): IHistoryRecord {
  const newIndexOf = new Map<IHistoryEntry, number>(newEntries.map((e, i) => [e, i]));
  const remap = (index: number | undefined): number | undefined => {
    const entry = index != null ? progress.entries[index] : undefined;
    return entry != null ? newIndexOf.get(entry) : undefined;
  };
  // Only ever a position to render at, never a subject that can go missing, so it lands on a neighbor instead of
  // being cleared — a workout with entries always has one selected.
  const clamp = (index: number | undefined): number | undefined => {
    if (index == null || newEntries.length === 0) {
      return undefined;
    }
    return remap(index) ?? Math.max(0, Math.min(index, newEntries.length - 1));
  };
  const keepAt = <T extends { entryIndex: number }>(value: T | undefined): T | undefined => {
    const entryIndex = value != null ? remap(value.entryIndex) : undefined;
    return value != null && entryIndex != null ? { ...value, entryIndex } : undefined;
  };
  const ui = progress.ui;
  const currentEntryIndex = clamp(progress.currentEntryIndex);
  const pickerState = ui?.exercisePicker?.state;
  return {
    ...progress,
    entries: newEntries.map((e, i) => (e.index === i ? e : { ...e, index: i })),
    currentEntryIndex,
    timerEntryIndex: remap(progress.timerEntryIndex),
    setTimer: keepAt(progress.setTimer),
    setTimerGetReady: keepAt(progress.setTimerGetReady),
    amrapModal: keepAt(progress.amrapModal),
    ui:
      ui == null
        ? ui
        : {
            ...ui,
            editModal: keepAt(ui.editModal),
            editSetModal: keepAt(ui.editSetModal),
            setTimerEditModal: keepAt(ui.setTimerEditModal),
            roundingModal: keepAt(ui.roundingModal),
            exerciseBottomSheet: keepAt(ui.exerciseBottomSheet),
            entryIndexEditMode: remap(ui.entryIndexEditMode),
            // The open swap picker writes straight into `entries[entryIndex]`, so a stale one retargets whoever
            // moved into that slot. Nested a level deeper than the rest, hence not a `keepAt`.
            exercisePicker:
              pickerState?.entryIndex == null
                ? ui.exercisePicker
                : { ...ui.exercisePicker, state: { ...pickerState, entryIndex: remap(pickerState.entryIndex) } },
            // The pager only scrolls when this flips — `currentEntryIndex` alone moves the highlight and leaves
            // the shown exercise behind. Flipped only when the selected entry actually moved, so the user keeps
            // looking at the exercise they were on.
            forceUpdateEntryIndex:
              currentEntryIndex !== progress.currentEntryIndex ? !ui.forceUpdateEntryIndex : ui.forceUpdateEntryIndex,
          },
  };
}

// Warmups count: they're work the user did and would have to redo. One definition, so the swap confirmation and
// the reconciliation below can't disagree about whether an entry is worth protecting.
export function Progress_hasCompletedWork(entry: IHistoryEntry): boolean {
  return entry.sets.some((set) => set.isCompleted) || entry.warmupSets.some((set) => set.isCompleted);
}

export function Progress_hasCompletedSetsForProgramExerciseId(progress: IHistoryRecord, key: string): boolean {
  return progress.entries.some(
    (entry) => entry.programExerciseId === key && !entry.changed && Progress_hasCompletedWork(entry)
  );
}

export function Progress_changeEquipment(
  dispatch: IDispatch,
  progressId: number,
  entryIndex: number,
  equipment: IEquipment
): void {
  updateState(
    dispatch,
    [Progress_lbProgress(progressId).p("entries").i(entryIndex).p("exercise").p("equipment").record(equipment)],
    "Change equipment"
  );
}

export function Progress_editNotes(dispatch: IDispatch, progressId: number, notes: string): void {
  updateState(dispatch, [Progress_lbProgress(progressId).p("notes").record(notes)], "Edit workout notes");
}

export function Progress_getDayData(progress: IHistoryRecord): IDayData {
  return {
    day: progress.day,
    week: progress.week,
    dayInWeek: progress.dayInWeek,
  };
}

function programSetToProgressSet(
  progressSet: ISet | undefined,
  programSet: IPlannerProgramExerciseEvaluatedSet,
  programSetIndex: number,
  index: number,
  programExercise: IPlannerProgramExerciseWithType,
  settings: ISettings
): ISet {
  return {
    ...progressSet,
    id: progressSet?.id ?? UidFactory_generateUid(6),
    vtype: "set",
    index,
    reps: programSet.maxrep,
    minReps: programSet.minrep,
    rpe: programSet.rpe,
    isUnilateral: Exercise_getIsUnilateral(programExercise.exerciseType, settings),
    originalWeight: programSet.weight,
    weight: ProgramSet_getEvaluatedWeight(programSet, programExercise.exerciseType, settings),
    isAmrap: programSet.isAmrap,
    logRpe: programSet.logRpe,
    label: programSet.label,
    timer: programSet.timer,
    setTimer: programSet.setTimer,
    isOverflowSetTimer: programSet.isOverflowSetTimer,
    auto: programSet.auto,
    askWeight: programSet.askWeight,
    programSetIndex,
  };
}

function mergeSetsByPosition(
  progressSets: ISet[],
  programSets: IPlannerProgramExerciseEvaluatedSet[],
  programExercise: IPlannerProgramExerciseWithType,
  settings: ISettings
): ISet[] {
  const newSets: ISet[] = [];
  for (let i = 0; i < Math.max(progressSets.length, programSets.length); i++) {
    const progressSet: ISet | undefined = progressSets[i];
    const programSet = programSets[i];
    if (!!progressSet?.isCompleted) {
      newSets.push(progressSet);
    } else if (programSet != null) {
      newSets.push(programSetToProgressSet(progressSet, programSet, i, newSets.length, programExercise, settings));
    }
  }
  return newSets;
}

function mergeSetsByProgramSetIndex(
  progressSets: ISet[],
  programSets: IPlannerProgramExerciseEvaluatedSet[],
  oldSetCount: number | undefined,
  programExercise: IPlannerProgramExerciseWithType,
  settings: ISettings
): ISet[] {
  const newSets: ISet[] = [];
  for (const progressSet of progressSets) {
    const programSetIndex = progressSet.programSetIndex!;
    const programSet = programSets[programSetIndex];
    if (progressSet.isCompleted) {
      newSets.push({ ...progressSet, index: newSets.length });
    } else if (programSet != null) {
      newSets.push(
        programSetToProgressSet(progressSet, programSet, programSetIndex, newSets.length, programExercise, settings)
      );
    }
  }
  const present = new Set(progressSets.map((s) => s.programSetIndex));
  programSets.forEach((programSet, programSetIndex) => {
    if (!present.has(programSetIndex) && programSetIndex >= (oldSetCount ?? 0)) {
      newSets.push(
        programSetToProgressSet(undefined, programSet, programSetIndex, newSets.length, programExercise, settings)
      );
    }
  });
  return newSets;
}

export function Progress_daySetCounts(program: IEvaluatedProgram, day: number): Partial<Record<string, number>> {
  const counts: Partial<Record<string, number>> = {};
  const programDay = Program_getProgramDay(program, day);
  for (const exercise of programDay ? Program_getProgramDayUsedExercises(programDay) : []) {
    counts[exercise.key] = PlannerProgramExercise_currentEvaluatedSetVariation(exercise)?.sets.length ?? 0;
  }
  return counts;
}

export function Progress_applyProgramExercise(
  progressEntry: IHistoryEntry | undefined,
  index: number,
  programExercise: IPlannerProgramExerciseWithType,
  settings: ISettings,
  forceWarmupSets?: boolean,
  oldSetCount?: number
): IHistoryEntry {
  const variationIndex = PlannerProgramExercise_currentEvaluatedSetVariationIndex(programExercise);
  const sets = programExercise.evaluatedSetVariations[variationIndex].sets;
  const programExerciseWarmupSets = PlannerProgramExercise_warmups(programExercise);

  if (progressEntry != null) {
    const newSets = progressEntry.sets.every((s) => s.programSetIndex != null)
      ? mergeSetsByProgramSetIndex(progressEntry.sets, sets, oldSetCount, programExercise, settings)
      : mergeSetsByPosition(progressEntry.sets, sets, programExercise, settings);
    let newWarmupSets = progressEntry.warmupSets;
    if (progressEntry.warmupSets.every((w) => !w.isCompleted)) {
      const firstWeight = newSets[0]?.weight;
      forceWarmupSets = forceWarmupSets || Reps_isEmpty(newSets);
      if (forceWarmupSets) {
        newWarmupSets =
          firstWeight != null
            ? WarmupScheme_build(
                programExercise.exerciseType,
                firstWeight,
                settings,
                programExerciseWarmupSets,
                progressEntry.warmupSets
              )
            : [];
      } else {
        newWarmupSets = progressEntry.warmupSets;
      }
    }

    return {
      ...progressEntry,
      exercise: progressEntry.changed ? progressEntry.exercise : programExercise.exerciseType,
      warmupSets: newWarmupSets,
      sets: newSets,
    };
  } else {
    const newSets = sets.map((set, i) => {
      const weight = ProgramSet_getEvaluatedWeight(set, programExercise.exerciseType, settings);
      return {
        vtype: "set" as const,
        id: UidFactory_generateUid(6),
        index: i,
        reps: set.maxrep,
        minReps: set.minrep,
        originalWeight: set.weight,
        isUnilateral: Exercise_getIsUnilateral(programExercise.exerciseType, settings),
        weight,
        rpe: set.rpe,
        logRpe: set.logRpe,
        isAmrap: set.isAmrap,
        label: set.label,
        timer: set.timer,
        setTimer: set.setTimer,
        isOverflowSetTimer: set.isOverflowSetTimer,
        auto: set.auto,
        askWeight: set.askWeight,
        programSetIndex: i,
      };
    });
    const firstWeight = newSets[0]?.weight;

    return {
      vtype: "history_entry",
      index,
      id: Progress_getEntryId(programExercise.exerciseType, programExercise.label),
      exercise: programExercise.exerciseType,
      programExerciseId: programExercise.key,
      sets: newSets,
      warmupSets:
        firstWeight != null
          ? WarmupScheme_build(programExercise.exerciseType, firstWeight, settings, programExerciseWarmupSets)
          : [],
    };
  }
}

export function Progress_getEntryId(exerciseType: IExerciseType, label?: string): string {
  return CollectionUtils_compact([label, Exercise_toKey(exerciseType)]).join("_");
}

export interface IApplyProgramDayOptions {
  // Restricts the pass to these exercises. Callers that pass it mean "just re-apply these" (equipment, exercise
  // data), so they never get structural work.
  programExerciseIds?: string[];
  // The day's keys in canonical order *before* the program changed, from `Program_getDayExerciseKeys`. Structure
  // is reconciled against this rather than against the entries alone: whether an exercise the day contains but
  // the workout lacks was never added or was removed by the user is only answerable by diffing the two programs.
  // Absent (fresh boot, restore, non-program change) means no structural work.
  oldDayKeys?: string[];
  // Per exercise key, how many sets the current variation had before the program changed. A program set missing
  // from the workout is appended only at or past this count; below it, the user deleted it. Absent means append.
  oldSetCounts?: Partial<Record<string, number>>;
  // Only read when inserting — a newly added exercise runs its update script the same way a freshly started
  // workout would, and that reads bodyweight.
  stats?: IStats;
}

// The entry list is the program day minus the user's overrides, recomputed from scratch each time. Every step is
// a function of (entries, oldDayKeys, newDayKeys), so applying the same program change twice is a no-op — the
// listener can fire more than once for one logical edit, and a second pass must not insert a second copy.
function reconcileStructure(
  progress: IHistoryRecord,
  program: IEvaluatedProgram,
  day: number,
  settings: ISettings,
  oldDayKeys: string[],
  stats: IStats
): IHistoryEntry[] {
  const dayExercises = Program_getDayExercisesInOrder(program, day);
  const newDayKeys = dayExercises.map((e) => e.key);

  // An exercise the day has but the workout doesn't is either one the user removed or one that was just added,
  // and only the diff can tell them apart. Removals therefore need nothing recorded on the record.
  const kept = progress.entries.filter(
    (entry) =>
      entry.programExerciseId == null ||
      entry.changed ||
      newDayKeys.indexOf(entry.programExerciseId) !== -1 ||
      Progress_hasCompletedWork(entry)
  );

  const entries = [...kept];
  const dayData = Program_getDayData(program, day);
  for (const exercise of dayExercises) {
    if (oldDayKeys.indexOf(exercise.key) !== -1) {
      continue;
    }
    if (entries.some((e) => e.programExerciseId === exercise.key)) {
      continue;
    }
    // Placed after whatever its program predecessor turned into, walking back past exercises the workout doesn't
    // have: an added line asserts a position relative to its neighbors, not a re-sort of the whole day.
    let at = 0;
    for (let i = newDayKeys.indexOf(exercise.key) - 1; i >= 0; i -= 1) {
      const predecessor = entries.findIndex((e) => e.programExerciseId === newDayKeys[i]);
      if (predecessor !== -1) {
        at = predecessor + 1;
        break;
      }
    }
    entries.splice(
      at,
      0,
      Program_nextHistoryEntry(program, dayData, at, exercise, stats, settings, progress.startTime)
    );
  }

  const commonBefore = oldDayKeys.filter((key) => newDayKeys.indexOf(key) !== -1);
  const commonAfter = newDayKeys.filter((key) => oldDayKeys.indexOf(key) !== -1);
  const isReordered =
    commonBefore.length !== commonAfter.length || commonBefore.some((key, i) => key !== commonAfter[i]);
  if (!isReordered) {
    return entries;
  }
  // Adhoc entries and orphans kept for their logged sets have no position of their own, so they take their
  // predecessor's and ride along with it — someone who added an accessory right after Squat meant it to be there.
  // Entries ahead of the first program exercise stay at the front.
  let inherited = -1;
  const sortKeys = entries.map((entry) => {
    const own = entry.programExerciseId != null ? newDayKeys.indexOf(entry.programExerciseId) : -1;
    if (own !== -1) {
      inherited = own;
    }
    return own !== -1 ? own : inherited;
  });
  return entries
    .map((entry, index) => ({ entry, index, sortKey: sortKeys[index] }))
    .sort((a, b) => (a.sortKey !== b.sortKey ? a.sortKey - b.sortKey : a.index - b.index))
    .map((e) => e.entry);
}

export function Progress_applyProgramDay(
  progress: IHistoryRecord,
  program: IEvaluatedProgram,
  day: number,
  settings: ISettings,
  options?: IApplyProgramDayOptions
): IHistoryRecord {
  const programExerciseIds = options?.programExerciseIds;
  const programDay = Program_getProgramDay(program, day);
  if (!programDay) {
    return progress;
  }
  // A caller that named exercises means "just re-apply these" and never gets structural work.
  const structural =
    programExerciseIds == null && options?.oldDayKeys != null
      ? reconcileStructure(progress, program, day, settings, options.oldDayKeys, options.stats ?? Stats_getEmpty())
      : undefined;
  const reindexed = structural != null ? Progress_reindexEntries(progress, structural) : progress;
  const newEntries = reindexed.entries.map((entry, index) => {
    if (entry.programExerciseId == null) {
      return entry;
    }
    if (programExerciseIds != null && !programExerciseIds.includes(entry.programExerciseId)) {
      return entry;
    }
    const programExercise = Program_getProgramExerciseForKeyAndDay(program, day, entry.programExerciseId);
    if (!programExercise) {
      return entry;
    }
    const oldSetCount = options?.oldSetCounts?.[entry.programExerciseId];
    return Progress_applyProgramExercise(entry, index, programExercise, settings, false, oldSetCount);
  });

  return { ...reindexed, entries: newEntries };
}

export function Progress_changeAmrapAction(
  effects: INativeEffect[],
  settings: ISettings,
  stats: IStats,
  progress: IHistoryRecord,
  action: IChangeAMRAPAction,
  subscription: ISubscription | undefined,
  onError?: IScriptErrorHandler
): IHistoryRecord {
  let newProgress = { ...progress };
  if (
    action.amrapValue == null &&
    action.amrapLeftValue == null &&
    action.rpeValue == null &&
    action.weightValue == null &&
    ObjectUtils_keys(action.userVars || {}).length === 0
  ) {
    return { ...newProgress, amrapModal: undefined };
  }
  if (action.amrapValue != null) {
    newProgress = Progress_updateAmrapRepsInExercise(newProgress, action.amrapValue);
  }
  if (action.amrapLeftValue != null) {
    newProgress = Progress_updateAmrapRepsLeftInExercise(newProgress, action.amrapLeftValue);
  }
  if (action.logRpe) {
    newProgress = Progress_updateRpeInExercise(newProgress, action.rpeValue);
  }
  if (action.weightValue != null) {
    newProgress = Progress_updateWeightInExercise(newProgress, action.weightValue);
  }
  const programExerciseId = action.programExercise?.key;
  if (ObjectUtils_keys(action.userVars || {}).length > 0 && programExerciseId != null) {
    newProgress = Progress_updateUserPromptedStateVars(newProgress, programExerciseId, action.userVars || {});
  }
  newProgress = Progress_completeAmrapSet(newProgress, action.entryIndex, action.setIndex, settings);
  if (action.programExercise) {
    newProgress = Progress_runUpdateScript(
      newProgress,
      action.programExercise,
      action.otherStates || {},
      action.entryIndex,
      action.setIndex,
      "workout",
      settings,
      stats,
      onError
    );
  }
  if (Progress_isFullyEmptyOrFinishedSet(newProgress)) {
    newProgress = Progress_stopTimer(effects, newProgress);
  }
  newProgress = Progress_maybeApplySuperset(newProgress, action.entryIndex, "workout");
  // A timed set keeps its set-timer modal open behind the amrap modal (see Progress_proceedAfterTimedSet).
  // If it was recorded via "Log & keep timing" (keepTiming), leave the clock running and don't start rest;
  // otherwise close the banner and start the deferred rest. For non-timed sets setTimerModal is already
  // undefined, so this is just the normal rest start.
  const amrapSetTimerModal = newProgress.setTimer;
  // Clearing the countdown too is not redundant. A field-by-field merge can legally leave both phase fields
  // set, and Progress_getActiveSetTimer only *prefers* the work clock — it never repairs the record. Drop
  // the work clock alone and the stale countdown becomes active again, reopening for a set just resolved.
  if (amrapSetTimerModal?.keepTiming) {
    newProgress = {
      ...newProgress,
      setTimer: { ...amrapSetTimerModal, keepTiming: undefined },
      setTimerGetReady: undefined,
    };
  } else {
    newProgress = { ...newProgress, setTimer: undefined, setTimerGetReady: undefined };
    // Intentionally "now", NOT backdated to the clock end like Progress_proceedAfterTimedSet does (see
    // time-based-exercises.md §5.2). The time spent in the AMRAP modal is data entry, not rest — backdating
    // would count it as elapsed rest and a short rest could be over the instant the user submits.
    // The playground has no rest timers (matches Progress_proceedAfterTimedSet + normal-set completion).
    if (!action.isPlayground) {
      newProgress = Progress_startTimer(
        effects,
        newProgress,
        new Date().getTime(),
        "workout",
        action.entryIndex,
        action.setIndex,
        settings,
        subscription
      );
    }
  }
  newProgress.intervals = History_resumeWorkout(
    effects,
    newProgress,
    action.isPlayground,
    NotificationPrefs_reminder(settings),
    subscription != null && Subscriptions_hasSubscription(subscription)
  );
  LiveActivityManager_updateLiveActivityForNextEntry(
    effects,
    newProgress,
    action.entryIndex,
    "workout",
    action.programExercise,
    settings,
    subscription
  );
  return { ...newProgress, amrapModal: undefined };
}

export interface ITimedSetDurations {
  left?: number;
  right?: number;
}

// Takes explicit durations rather than deriving them from the clock: a completed `auto` set backdates the
// next set's clock into the future, so Date.now() against it went negative and recorded [25, -25, 0].
export function Progress_settleTimedSet(
  effects: INativeEffect[],
  settings: ISettings,
  stats: IStats,
  progress: IHistoryRecord,
  entryIndex: number,
  setIndex: number,
  mode: IProgressMode,
  durations: ITimedSetDurations,
  ctx: {
    programExercise?: IPlannerProgramExercise;
    otherStates?: IByExercise<IProgramState>;
    subscription?: ISubscription;
    isPlayground?: boolean;
  },
  onError?: IScriptErrorHandler
): IHistoryRecord {
  let current = progress;
  for (let pass = 0; pass < 4; pass += 1) {
    const phase = Progress_getActiveSetTimer(current);
    if (phase == null || phase.entryIndex !== entryIndex || phase.setIndex !== setIndex) {
      return current;
    }
    if (phase.phase === "getReady") {
      current = Progress_startSetTimerWork(current, phase.startedAt);
      continue;
    }
    const setsKey = mode === "warmup" ? "warmupSets" : "sets";
    const set = current.entries[entryIndex]?.[setsKey][setIndex];
    if (set == null) {
      return current;
    }
    const reported = phase.side === "left" ? durations.left : durations.right;
    current = Progress_completeSetAction(
      effects,
      settings,
      stats,
      current,
      {
        type: "CompleteSetAction",
        entryIndex,
        setIndex,
        mode,
        programExercise: ctx.programExercise,
        otherStates: ctx.otherStates,
        forceUpdateEntryIndex: false,
        isExternal: true,
        isPlayground: ctx.isPlayground ?? false,
        recordedSeconds: reported ?? TimedSet_recordedFor(set, phase.side) ?? set.setTimer,
      },
      ctx.subscription,
      onError
    );
    const after = current.entries[entryIndex]?.[setsKey][setIndex];
    if (after == null || TimedSet_recordedFor(after, phase.side) == null) {
      return current;
    }
  }
  return current;
}

export function Progress_completeSetAction(
  effects: INativeEffect[],
  settings: ISettings,
  stats: IStats,
  progress: IHistoryRecord,
  action: ICompleteSetAction,
  subscription: ISubscription | undefined,
  onError?: IScriptErrorHandler
): IHistoryRecord {
  const setTimerModal = progress.setTimer;
  const wasSetTimerOpen =
    action.mode === "workout" &&
    setTimerModal != null &&
    setTimerModal.entryIndex === action.entryIndex &&
    setTimerModal.setIndex === action.setIndex;
  const countdown = progress.setTimerGetReady;
  if (
    action.mode === "workout" &&
    !wasSetTimerOpen &&
    countdown != null &&
    countdown.entryIndex === action.entryIndex &&
    countdown.setIndex === action.setIndex
  ) {
    return progress;
  }
  // A Stop/Log tap from the set-timer banner (keepSetTimerRunning is set only by those) is a deferred user
  // action — if the clock already auto-completed, advanced, or closed just before the event landed, the banner
  // is stale and completing here would fall through to normal toggling and flip an already-completed set back
  // off. Thunk_recordSetTimer guards this before dispatching; the playground dispatches directly, so guard here
  // too (safe for every path: the thunk/watch already pre-check, and auto-fires don't set keepSetTimerRunning).
  if (action.keepSetTimerRunning != null && !wasSetTimerOpen) {
    return progress;
  }
  const oldSet = progress.entries[action.entryIndex][action.mode === "warmup" ? "warmupSets" : "sets"][action.setIndex];
  const timedSide = setTimerModal?.side ?? "bilateral";
  const recordedThisSide = TimedSet_recordedFor(oldSet, timedSide);

  if (wasSetTimerOpen && setTimerModal != null && timedSide === "left") {
    const recorded =
      recordedThisSide ?? action.recordedSeconds ?? Math.round((Date.now() - setTimerModal.startedAt) / 1000);
    let banked = lf(progress)
      .p("entries")
      .i(action.entryIndex)
      .p("sets")
      .i(action.setIndex)
      .p("completedSetTimerLeft")
      .set(recorded);
    if (!action.keepSetTimerRunning) {
      const target = oldSet.setTimer;
      const reachedTarget =
        target != null && !oldSet.isOverflowSetTimer && Date.now() - setTimerModal.startedAt >= target * 1000;
      const endedAt = reachedTarget ? setTimerModal.startedAt + target * 1000 : Date.now();
      const handedOff = Progress_handOffToOtherSide(
        banked,
        action.entryIndex,
        action.setIndex,
        settings,
        endedAt,
        setTimerModal.nonce,
        action.isPlayground
      );
      if (handedOff === banked) {
        return Progress_completeSetAction(
          effects,
          settings,
          stats,
          { ...banked, setTimer: undefined, setTimerGetReady: undefined },
          { ...action, keepSetTimerRunning: undefined, recordedSeconds: undefined },
          subscription,
          onError
        );
      }
      banked = handedOff;
    }
    LiveActivityManager_updateLiveActivityForNextEntry(
      effects,
      banked,
      action.entryIndex,
      action.mode,
      action.programExercise,
      settings,
      subscription
    );
    return banked;
  }

  // Stopping the clock on a set that's already logged (e.g. after "Log & keep timing"): just update the
  // recorded time and close/keep the banner — don't run completion, which would toggle the set off.
  if (wasSetTimerOpen && setTimerModal != null && oldSet.isCompleted) {
    const recorded =
      recordedThisSide ?? action.recordedSeconds ?? Math.round((Date.now() - setTimerModal.startedAt) / 1000);
    let stopped = lf(progress)
      .p("entries")
      .i(action.entryIndex)
      .p("sets")
      .i(action.setIndex)
      .p("completedSetTimer")
      .set(recorded);
    if (!action.keepSetTimerRunning) {
      stopped = Progress_proceedAfterTimedSet(
        effects,
        stopped,
        action.entryIndex,
        action.setIndex,
        settings,
        subscription,
        action.isPlayground
      );
    }
    stopped.intervals = History_resumeWorkout(
      effects,
      stopped,
      action.isPlayground,
      NotificationPrefs_reminder(settings),
      subscription != null && Subscriptions_hasSubscription(subscription)
    );
    LiveActivityManager_updateLiveActivityForNextEntry(
      effects,
      stopped,
      action.entryIndex,
      action.mode,
      action.programExercise,
      settings,
      subscription
    );
    return stopped;
  }

  // Completing a timed set from its running clock: record the elapsed time first (derived from when the
  // clock started, unless the surface passed an explicit recordedSeconds).
  if (wasSetTimerOpen && setTimerModal != null && !oldSet.isCompleted && recordedThisSide == null) {
    const recorded = action.recordedSeconds ?? Math.round((Date.now() - setTimerModal.startedAt) / 1000);
    progress = lf(progress)
      .p("entries")
      .i(action.entryIndex)
      .p("sets")
      .i(action.setIndex)
      .p("completedSetTimer")
      .set(recorded);
  }

  const hasUserPromptedVars = action.programExercise && ProgramExercise_hasUserPromptedVars(action.programExercise);
  let newProgress = Progress_completeSet(
    progress,
    action.entryIndex,
    action.setIndex,
    action.mode,
    !!hasUserPromptedVars,
    settings,
    action.isPlayground
  );
  const newSet =
    newProgress.entries[action.entryIndex][action.mode === "warmup" ? "warmupSets" : "sets"][action.setIndex];
  const didFinish = !oldSet.isCompleted && newSet.isCompleted;
  // First tap on a timed set just opened its clock (see Progress_completeSet) — nothing is completed
  // yet, so skip the completion side-effects and only refresh the live activity to show the timer.
  const startedTimer = Progress_getActiveSetTimer(newProgress);
  const justStartedSetTimer =
    !wasSetTimerOpen &&
    !newSet.isCompleted &&
    startedTimer?.entryIndex === action.entryIndex &&
    startedTimer?.setIndex === action.setIndex;
  if (justStartedSetTimer) {
    // Starting this set's clock means the previous set's rest is over — stop it (and cancel its pending
    // "rest is over" notification) so it doesn't fire in the middle of this set's clock.
    if (newProgress.timerSince != null) {
      newProgress = Progress_stopTimer(effects, newProgress);
    }
    LiveActivityManager_updateLiveActivityForNextEntry(
      effects,
      newProgress,
      action.entryIndex,
      action.mode,
      action.programExercise,
      settings,
      subscription
    );
    return newProgress;
  }
  if (action.programExercise && !newProgress.amrapModal) {
    newProgress = Progress_runUpdateScript(
      newProgress,
      action.programExercise,
      action.otherStates || {},
      action.entryIndex,
      action.setIndex,
      action.mode,
      settings,
      stats,
      onError
    );
  }

  if (Progress_isFullyEmptyOrFinishedSet(newProgress)) {
    newProgress = Progress_stopTimer(effects, newProgress);
  }
  if (didFinish) {
    newProgress = Progress_maybeApplySuperset(newProgress, action.entryIndex, action.mode);
  }
  // Non-timed sets start their rest timer here. Timed sets defer it to Progress_proceedAfterTimedSet
  // (below) so a set logged via "Log & keep timing" doesn't start resting while its clock still runs.
  if (!action.isPlayground && newSet.setTimer == null) {
    newProgress = Progress_startTimer(
      effects,
      newProgress,
      new Date().getTime(),
      action.mode,
      action.entryIndex,
      action.setIndex,
      settings,
      subscription
    );
  }
  // After a timed set is recorded+completed from its clock, advance to the next timed set or close the
  // banner and start rest — the one place that decision lives. "Log & keep timing" skips it.
  if (wasSetTimerOpen && !action.keepSetTimerRunning) {
    newProgress = Progress_proceedAfterTimedSet(
      effects,
      newProgress,
      action.entryIndex,
      action.setIndex,
      settings,
      subscription,
      action.isPlayground
    );
  } else if (
    wasSetTimerOpen &&
    action.keepSetTimerRunning &&
    newProgress.amrapModal != null &&
    newProgress.setTimer != null
  ) {
    // Recorded via "Log & keep timing" and the AMRAP modal opened on top: mark the clock so it survives
    // the AMRAP resolution (Progress_changeAmrapAction would otherwise close it).
    newProgress = {
      ...newProgress,
      setTimer: { ...newProgress.setTimer, keepTiming: true },
    };
  }
  newProgress.intervals = History_resumeWorkout(
    effects,
    newProgress,
    action.isPlayground,
    NotificationPrefs_reminder(settings),
    subscription != null && Subscriptions_hasSubscription(subscription)
  );
  LiveActivityManager_updateLiveActivityForNextEntry(
    effects,
    newProgress,
    action.entryIndex,
    action.mode,
    action.programExercise,
    settings,
    subscription
  );
  // The pager scrolls only on a flip of this flag; the superset advance above moves currentEntryIndex
  // without one, and timed-set completions dispatch with the flag off, so the thumbnail moved while the
  // card stayed. An EMOM advance already flipped it — flip exactly once.
  const entryChanged = (newProgress.currentEntryIndex ?? 0) !== (progress.currentEntryIndex ?? 0);
  const alreadyFlipped = !!newProgress.ui?.forceUpdateEntryIndex !== !!progress.ui?.forceUpdateEntryIndex;
  if ((action.forceUpdateEntryIndex || entryChanged) && !alreadyFlipped) {
    newProgress = {
      ...newProgress,
      ui: { ...newProgress.ui, forceUpdateEntryIndex: !newProgress.ui?.forceUpdateEntryIndex },
    };
  }
  if (action.isExternal) {
    newProgress = {
      ...newProgress,
      ui: { ...newProgress.ui, isExternal: true },
    };
  }
  return newProgress;
}

export function Progress_forceUpdateEntryIndex(dispatch: IDispatch): void {
  updateProgress(
    dispatch,
    [
      lb<IHistoryRecord>()
        .pi("ui", {})
        .p("forceUpdateEntryIndex")
        .recordModify((v) => !v),
    ],
    "Force update entry index"
  );
}

export function Progress_finishWorkout(
  effects: INativeEffect[],
  storage: IStorage,
  progress: IHistoryRecord,
  healthSync: boolean
): IStorage {
  const settings = storage.settings;
  const programIndex = storage.programs.findIndex((p) => p.id === progress.programId)!;
  const program = progress.programId === emptyProgramId ? Program_createEmptyProgram() : storage.programs[programIndex];
  const evaluatedProgram = program ? Program_evaluate(program, settings) : undefined;
  Progress_stopTimer(effects, progress);
  const historyRecord = History_finishProgramDay(
    progress,
    storage.settings,
    progress.day,
    evaluatedProgram,
    storage.stats
  );
  let newHistory;
  if (!Progress_isCurrent(progress)) {
    newHistory = storage.history.map((h) => (h.id === progress.id ? historyRecord : h));
  } else {
    newHistory = [historyRecord, ...storage.history];
  }
  const { program: newProgram, exerciseData: exerciseDataChanges } =
    Progress_isCurrent(progress) && program != null
      ? Program_runAllFinishDayScripts(program, progress, storage.stats, settings)
      : { program, exerciseData: {} };
  const newPrograms = newProgram != null ? lf(storage.programs).i(programIndex).set(newProgram) : storage.programs;
  const newSettingsExerciseData = deepmerge(storage.settings.exerciseData, exerciseDataChanges);
  return {
    ...storage,
    progress: Progress_isCurrent(progress) ? [] : storage.progress,
    history: newHistory,
    workoutOutcomes: Progress_isCurrent(progress)
      ? WorkoutOutcome_add(storage.workoutOutcomes, {
          id: historyRecord.id,
          outcome: "finish",
          healthSync,
          endTime: historyRecord.endTime ?? Date.now(),
        })
      : storage.workoutOutcomes,
    programs: newPrograms,
    settings: {
      ...storage.settings,
      exerciseData: newSettingsExerciseData,
    },
  };
}
