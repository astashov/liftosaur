import { IExerciseType, IUnit, IWeight } from "../../types";
import {
  IRecapBigLift,
  IRecapContext,
  IRecapDefinition,
  IRecapEvidence,
  IRecapFacts,
  IRecapGroup,
  IRecapLiftFacts,
  IRecapEntry,
  IRecapLocalTime,
  IRecapPlateMilestone,
  IRecapPr,
  IRecapRecord,
  IRecapRepPr,
  IRecapSet,
  IRecapWorkoutTime,
  IRecapYearTime,
} from "./recapTypes";
import { RecapCalendar_daysInYear } from "./recapCalendar";
import { IWorkoutTimeEstimateExercise, WorkoutTimeEstimate_dayParts } from "../workoutTimeEstimate";

const MINUTE_MS = 60 * 1000;
const WEEK_MS = 7 * 24 * 60 * MINUTE_MS;
const KG_TO_LB = 2.20462;
const MIN_WORKOUT_MINUTES = 5;
const FALLBACK_MAX_MINUTES = 240;
const SESSION_GAP_MINUTES = 60;
const LAST_SET_MINUTES = 3;
const REST_GAP_CAP_MINUTES = 10;
const SET_WORK_MINUTES = 0.5;
const DEFAULT_REST_TIMER_SECONDS = 180;
const E1RM_MAX_REPS = 10;
const CLUB_MAX_REPS = 5;
const OUTLIER_WINDOW_MS = 8 * WEEK_MS;
const MIN_LIFT_SESSIONS = 5;
const REP_PR_MAX_REPS = 20;
const REP_PR_MIN_SHARE_OF_HEAVIEST = 0.6;
const KG_PLATE_TOLERANCE_LB = 0.5;
const BIG_LIFTS: IRecapBigLift[] = ["squat", "benchPress", "deadlift", "overheadPress"];
const PLATE_LADDERS: Record<IUnit, number[]> = {
  lb: [135, 225, 315, 405],
  kg: [60, 100, 140, 180].map((kg) => kg * KG_TO_LB - KG_PLATE_TOLERANCE_LB),
};

interface IRepBest {
  reps: number;
  evidence: IRecapEvidence;
}

interface ILiftState {
  exercise: IExerciseType;
  facts: IRecapLiftFacts;
  window: Array<{ time: number; e1rm: number }>;
  maxSoFarLb: number;
  hadSessionThisYear: boolean;
  priorReps: Map<number, number>;
  currentReps: Map<number, IRepBest>;
  plates: Partial<Record<IUnit, IRecapPlateMilestone>>;
}

interface IRecapPrSet {
  weightLb: number;
  reps: number;
  value: number;
}

interface IYearPr {
  baseline: number;
  pr: IRecapPr;
}

interface IPrState {
  exercise: IExerciseType;
  maxWeight?: number;
  maxE1rm?: number;
  weightPr?: IYearPr;
  e1rmPr?: IYearPr;
}

export interface IRecapFold {
  records: IRecapRecord[];
  index: number;
  definition: IRecapDefinition;
  ctx: IRecapContext;
  byYear: Record<number, { workouts: number; tonnageLb: number }>;
  timeByYear: Record<number, IRecapYearTime>;
  weeks: Set<number>;
  weekdayWeeks: Array<Set<number>>;
  hourCounts: number[];
  dayCounts: number[];
  activeMinutes: number;
  restMinutes: number;
  sets: number;
  setsWithTimestamp: number;
  reps: number;
  exerciseSets: Map<string, { exercise: IExerciseType; sets: number }>;
  groupSets: Record<IRecapGroup, number>;
  programWeeks: Map<string, Set<number>>;
  lifts: Partial<Record<IRecapBigLift, ILiftState>>;
  longestWorkout?: { recordId: number; date: number; minutes: number };
  outlierSetsDropped: number;
  prStates: Map<string, IPrState>;
  prCountByYear: Record<number, number>;
  prDays: number[];
}

export function RecapFacts_toLb(weight: IWeight | undefined): number {
  if (weight == null || typeof weight.value !== "number") {
    return 0;
  }
  return weight.unit === "kg" ? weight.value * KG_TO_LB : weight.value;
}

function isDone(set: IRecapSet): boolean {
  return (set.completedReps ?? 0) > 0 || (set.completedRepsLeft ?? 0) > 0;
}

function volumeReps(set: IRecapSet): number {
  const isTwoSided = set.isUnilateral || set.completedRepsLeft != null;
  return (set.completedReps ?? 0) + (isTwoSided ? (set.completedRepsLeft ?? 0) : 0);
}

function strengthReps(set: IRecapSet): number {
  if (set.isUnilateral) {
    return Math.round(((set.completedReps ?? 0) + (set.completedRepsLeft ?? 0)) / 2);
  }
  return set.completedReps ?? 0;
}

function epley(lb: number, reps: number): number {
  return reps === 1 ? lb : lb * (1 + reps / 30);
}

function setTimes(record: IRecapRecord): number[] {
  const times = new Set<number>();
  for (const entry of record.entries) {
    for (const set of entry.sets) {
      if (isDone(set) && set.timestamp) {
        times.add(set.timestamp);
      }
    }
  }
  return Array.from(times).sort((a, b) => a - b);
}

function segmentsOf(times: number[]): number[][] {
  const segments: number[][] = [];
  for (let i = 0; i < times.length; i++) {
    if (i === 0 || (times[i] - times[i - 1]) / MINUTE_MS > SESSION_GAP_MINUTES) {
      segments.push([]);
    }
    segments[segments.length - 1].push(times[i]);
  }
  return segments;
}

export function RecapFacts_workoutTime(record: IRecapRecord, restTimerSeconds?: number): IRecapWorkoutTime {
  const times = setTimes(record);
  if (times.length >= 2) {
    const segments = segmentsOf(times);
    return {
      minutes: segments.reduce((sum, s) => sum + (s[s.length - 1] - s[0]) / MINUTE_MS + LAST_SET_MINUTES, 0),
      restMinutes: measuredRestMinutes(segments),
      hasSetTimes: true,
      isEstimated: false,
    };
  }
  const estimate = WorkoutTimeEstimate_dayParts(estimateExercises(record), {
    rest: restTimerSeconds ?? DEFAULT_REST_TIMER_SECONDS,
  });
  const estimateMs = estimate.workMs + estimate.restMs;
  const length = record.endTime == null ? 0 : (record.endTime - record.startTime) / MINUTE_MS;
  if (length > 0 && length <= FALLBACK_MAX_MINUTES) {
    const restShare = estimateMs > 0 ? estimate.restMs / estimateMs : 0;
    return { minutes: length, restMinutes: length * restShare, hasSetTimes: false, isEstimated: false };
  }
  if (estimateMs > 0) {
    return {
      minutes: estimateMs / MINUTE_MS,
      restMinutes: estimate.restMs / MINUTE_MS,
      hasSetTimes: false,
      isEstimated: true,
    };
  }
  return { minutes: undefined, restMinutes: 0, hasSetTimes: false, isEstimated: false };
}

function estimateExercises(record: IRecapRecord): IWorkoutTimeEstimateExercise[] {
  return record.entries.map((entry) => ({
    isUnilateral: entry.sets.some((set) => set.isUnilateral),
    sets: entry.sets
      .filter(isDone)
      .map((set) => ({ reps: Math.max(set.completedReps ?? 0, set.completedRepsLeft ?? 0) })),
  }));
}

function measuredRestMinutes(segments: number[][]): number {
  let rest = 0;
  for (const segment of segments) {
    for (let i = 1; i < segment.length; i++) {
      const gap = Math.min((segment[i] - segment[i - 1]) / MINUTE_MS, REST_GAP_CAP_MINUTES);
      rest += Math.max(0, gap - SET_WORK_MINUTES);
    }
  }
  return rest;
}

function bigLiftOf(exercise: IExerciseType): IRecapBigLift | undefined {
  const lift = BIG_LIFTS.find((l) => l === exercise.id);
  return lift != null && (exercise.equipment ?? "barbell") === "barbell" ? lift : undefined;
}

function newLiftState(exercise: IExerciseType): ILiftState {
  return {
    exercise: { id: exercise.id, equipment: exercise.equipment ?? "barbell" },
    facts: { sessionsByYear: {}, heaviestByYear: {}, e1rmByYear: {}, e1rm5ByYear: {} },
    window: [],
    maxSoFarLb: 0,
    hadSessionThisYear: false,
    priorReps: new Map(),
    currentReps: new Map(),
    plates: {},
  };
}

function isOutlier(lift: ILiftState, e1rm: number, time: number, ratio: number | undefined): boolean {
  if (ratio == null) {
    return false;
  }
  lift.window = lift.window.filter((w) => w.time >= time - OUTLIER_WINDOW_MS);
  if (lift.window.length === 0) {
    return false;
  }
  const baseline = Math.max(...lift.window.map((w) => w.e1rm));
  return e1rm > baseline * ratio;
}

function updatePlates(lift: ILiftState, lb: number, evidence: IRecapEvidence): void {
  for (const unit of ["lb", "kg"] as const) {
    PLATE_LADDERS[unit].forEach((threshold, i) => {
      const plates = i + 1;
      if (lb >= threshold && lift.maxSoFarLb < threshold && (lift.plates[unit]?.plates ?? 0) < plates) {
        lift.plates[unit] = { exercise: lift.exercise, plates, evidence };
      }
    });
  }
}

function maxIn(record: Record<number, number>, year: number, value: number): void {
  record[year] = Math.max(record[year] ?? 0, value);
}

function entryBest(entry: IRecapEntry, ctx: IRecapContext): { weight?: IRecapPrSet; e1rm?: IRecapPrSet } {
  let weight: IRecapPrSet | undefined;
  let e1rm: IRecapPrSet | undefined;
  for (const set of entry.sets) {
    const lb = RecapFacts_toLb(set.completedWeight ?? set.weight);
    if (!isDone(set) || lb <= 0) {
      continue;
    }
    const reps = strengthReps(set);
    const candidate = { weightLb: lb, reps, value: lb };
    if (weight == null || lb > weight.value) {
      weight = candidate;
    }
    const estimate = ctx.oneRepMaxLb != null ? ctx.oneRepMaxLb(lb, reps, set.completedRpe ?? set.rpe) : epley(lb, reps);
    if (e1rm == null || estimate > e1rm.value) {
      e1rm = { ...candidate, value: estimate };
    }
  }
  return { weight, e1rm };
}

function prStep(
  best: IRecapPrSet | undefined,
  previous: number | undefined,
  ratio: number | undefined
): "pr" | "first" | "none" | "outlier" {
  if (best == null) {
    return "none";
  }
  if (previous == null) {
    return "first";
  }
  if (best.value <= previous) {
    return "none";
  }
  return ratio != null && best.value > previous * ratio ? "outlier" : "pr";
}

function yearPrOf(
  exercise: IExerciseType,
  earlier: IYearPr | undefined,
  kind: "weight" | "e1rm",
  set: IRecapPrSet,
  previous: number,
  time: number
): IYearPr {
  const baseline = earlier?.baseline ?? previous;
  return {
    baseline,
    pr: {
      exercise,
      kind,
      weightLb: set.weightLb,
      reps: set.reps,
      valueLb: set.value,
      previousLb: baseline,
      date: time,
    },
  };
}

function trackPrs(
  fold: IRecapFold,
  entry: IRecapEntry,
  key: string,
  time: number,
  local: IRecapLocalTime,
  isCurrent: boolean
): void {
  const best = entryBest(entry, fold.ctx);
  const state = fold.prStates.get(key) ?? { exercise: entry.exercise };
  fold.prStates.set(key, state);
  const ratio = fold.definition.outlierRatio;
  const weightStep = prStep(best.weight, state.maxWeight, ratio);
  const e1rmStep = prStep(best.e1rm, state.maxE1rm, ratio);
  if (weightStep === "pr" && isCurrent) {
    state.weightPr = yearPrOf(entry.exercise, state.weightPr, "weight", best.weight!, state.maxWeight!, time);
  }
  if (e1rmStep === "pr" && isCurrent) {
    state.e1rmPr = yearPrOf(entry.exercise, state.e1rmPr, "e1rm", best.e1rm!, state.maxE1rm!, time);
  }
  if (weightStep === "pr" || weightStep === "first") {
    state.maxWeight = best.weight!.value;
  }
  if (e1rmStep === "pr" || e1rmStep === "first") {
    state.maxE1rm = best.e1rm!.value;
  }
  if (weightStep === "pr" || e1rmStep === "pr") {
    fold.prCountByYear[local.year] = (fold.prCountByYear[local.year] ?? 0) + 1;
    if (isCurrent) {
      fold.prDays.push(local.dayOfYear);
    }
  }
}

function addRecord(fold: IRecapFold, record: IRecapRecord): void {
  const workoutTime = RecapFacts_workoutTime(record, fold.ctx.restTimerSeconds);
  const minutes = workoutTime.minutes;
  if (!workoutTime.isEstimated && minutes != null && minutes < MIN_WORKOUT_MINUTES) {
    return;
  }
  const time = setTimes(record)[0] ?? record.startTime;
  const local = fold.ctx.localTime(time);
  const year = fold.definition.year;
  if (local.year > year) {
    return;
  }
  const isCurrent = local.year === year;
  const yearStats = fold.byYear[local.year] ?? { workouts: 0, tonnageLb: 0 };
  fold.byYear[local.year] = yearStats;
  yearStats.workouts += 1;
  const yearTime = fold.timeByYear[local.year] ?? { activeMinutes: 0, restMinutes: 0, sets: 0, timedSets: 0 };
  fold.timeByYear[local.year] = yearTime;
  yearTime.activeMinutes += minutes ?? 0;
  yearTime.restMinutes += workoutTime.restMinutes;

  if (isCurrent) {
    fold.weeks.add(local.weekOrdinal);
    fold.weekdayWeeks[local.weekday].add(local.weekOrdinal);
    fold.hourCounts[local.hour] += 1;
    fold.dayCounts[local.dayOfYear] += 1;
    if (minutes != null) {
      fold.activeMinutes += minutes;
      if (!workoutTime.isEstimated && (fold.longestWorkout == null || minutes > fold.longestWorkout.minutes)) {
        fold.longestWorkout = { recordId: record.id, date: time, minutes };
      }
    }
    fold.restMinutes += workoutTime.restMinutes;
    const program = (record.programName ?? "").trim();
    if (program) {
      const weeks = fold.programWeeks.get(program) ?? new Set<number>();
      weeks.add(local.weekOrdinal);
      fold.programWeeks.set(program, weeks);
    }
  }

  const hasSetTimes = workoutTime.hasSetTimes;
  const sessionLifts = new Map<IRecapBigLift, number>();
  for (const entry of record.entries) {
    const liftId = bigLiftOf(entry.exercise);
    const lift = liftId != null ? (fold.lifts[liftId] ?? newLiftState(entry.exercise)) : undefined;
    if (liftId != null && lift != null) {
      fold.lifts[liftId] = lift;
    }
    const exerciseKey = `${entry.exercise.id}_${entry.exercise.equipment ?? ""}`;
    for (const set of entry.sets) {
      if (!isDone(set)) {
        continue;
      }
      const reps = volumeReps(set);
      const lb = RecapFacts_toLb(set.completedWeight ?? set.weight);
      yearStats.tonnageLb += reps * lb;
      yearTime.sets += 1;
      if (hasSetTimes && set.timestamp) {
        yearTime.timedSets += 1;
      }
      if (isCurrent) {
        fold.sets += 1;
        fold.reps += reps;
        if (hasSetTimes && set.timestamp) {
          fold.setsWithTimestamp += 1;
        }
        const ex = fold.exerciseSets.get(exerciseKey) ?? { exercise: entry.exercise, sets: 0 };
        ex.sets += 1;
        fold.exerciseSets.set(exerciseKey, ex);
        const groups = fold.ctx.groupsOf(entry.exercise) ?? [];
        for (const group of groups) {
          fold.groupSets[group] += 1 / groups.length;
        }
      }
      if (liftId == null || lift == null || lb <= 0) {
        continue;
      }
      if (!sessionLifts.has(liftId)) {
        sessionLifts.set(liftId, 0);
        lift.facts.sessionsByYear[local.year] = (lift.facts.sessionsByYear[local.year] ?? 0) + 1;
      }
      const prReps = strengthReps(set);
      const e1rm = epley(lb, prReps);
      if (isOutlier(lift, e1rm, record.startTime, fold.definition.outlierRatio)) {
        fold.outlierSetsDropped += 1;
        continue;
      }
      sessionLifts.set(liftId, Math.max(sessionLifts.get(liftId) ?? 0, e1rm));
      const evidence: IRecapEvidence = { recordId: record.id, date: time, weightLb: lb, reps: prReps };
      maxIn(lift.facts.heaviestByYear, local.year, lb);
      if (isCurrent && (lift.facts.heaviest == null || lb > lift.facts.heaviest.weightLb)) {
        lift.facts.heaviest = evidence;
      }
      if (prReps <= E1RM_MAX_REPS) {
        maxIn(lift.facts.e1rmByYear, local.year, e1rm);
      }
      if (prReps <= CLUB_MAX_REPS) {
        maxIn(lift.facts.e1rm5ByYear, local.year, e1rm);
      }
      const weightKey = Math.round(lb);
      if (isCurrent) {
        const best = lift.currentReps.get(weightKey);
        if (best == null || prReps > best.reps) {
          lift.currentReps.set(weightKey, { reps: prReps, evidence });
        }
        if (lift.hadSessionThisYear) {
          updatePlates(lift, lb, evidence);
        }
      } else {
        lift.priorReps.set(weightKey, Math.max(lift.priorReps.get(weightKey) ?? 0, prReps));
      }
      lift.maxSoFarLb = Math.max(lift.maxSoFarLb, lb);
    }
    trackPrs(fold, entry, exerciseKey, time, local, isCurrent);
  }
  sessionLifts.forEach((best, liftId) => {
    const lift = fold.lifts[liftId]!;
    if (best > 0) {
      lift.window.push({ time: record.startTime, e1rm: best });
    }
    if (isCurrent) {
      lift.hadSessionThisYear = true;
    }
  });
}

export function RecapFacts_start(
  records: IRecapRecord[],
  definition: IRecapDefinition,
  ctx: IRecapContext
): IRecapFold {
  return {
    records: [...records].sort((a, b) => a.startTime - b.startTime || a.id - b.id),
    index: 0,
    definition,
    ctx,
    byYear: {},
    timeByYear: {},
    weeks: new Set(),
    weekdayWeeks: Array.from({ length: 7 }, () => new Set<number>()),
    hourCounts: Array(24).fill(0),
    dayCounts: Array(RecapCalendar_daysInYear(definition.year)).fill(0),
    activeMinutes: 0,
    restMinutes: 0,
    sets: 0,
    setsWithTimestamp: 0,
    reps: 0,
    exerciseSets: new Map(),
    groupSets: { arms: 0, legs: 0, push: 0, pull: 0, core: 0 },
    programWeeks: new Map(),
    lifts: {},
    outlierSetsDropped: 0,
    prStates: new Map(),
    prCountByYear: {},
    prDays: [],
  };
}

export function RecapFacts_step(fold: IRecapFold, budgetMs: number, now: () => number): boolean {
  const start = now();
  while (fold.index < fold.records.length) {
    addRecord(fold, fold.records[fold.index]);
    fold.index += 1;
    if (now() - start >= budgetMs) {
      break;
    }
  }
  return fold.index >= fold.records.length;
}

function repPrOf(lift: ILiftState, year: number): IRecapRepPr | undefined {
  if ((lift.facts.sessionsByYear[year] ?? 0) < MIN_LIFT_SESSIONS) {
    return undefined;
  }
  const heaviest = lift.facts.heaviestByYear[year] ?? 0;
  const prior = Array.from(lift.priorReps.entries());
  let best: IRecapRepPr | undefined;
  lift.currentReps.forEach(({ reps, evidence }, weight) => {
    if (reps > REP_PR_MAX_REPS || weight < heaviest * REP_PR_MIN_SHARE_OF_HEAVIEST) {
      return;
    }
    const comparable = prior.filter(([w]) => w >= weight).map(([, r]) => r);
    if (comparable.length === 0 || Math.max(...comparable) >= reps) {
      return;
    }
    const isBetter =
      best == null ||
      evidence.weightLb > best.evidence.weightLb ||
      (evidence.weightLb === best.evidence.weightLb && reps > best.evidence.reps);
    if (isBetter) {
      best = { exercise: lift.exercise, evidence, previousBestReps: Math.max(...comparable) };
    }
  });
  return best;
}

export function RecapFacts_finish(fold: IRecapFold): IRecapFacts {
  const year = fold.definition.year;
  const lifts: Partial<Record<IRecapBigLift, IRecapLiftFacts>> = {};
  const plateMilestones: Partial<Record<IUnit, IRecapPlateMilestone>> = {};
  let repPr: IRecapRepPr | undefined;
  for (const liftId of BIG_LIFTS) {
    const lift = fold.lifts[liftId];
    if (lift == null) {
      continue;
    }
    lifts[liftId] = lift.facts;
    for (const unit of ["lb", "kg"] as const) {
      const plate = lift.plates[unit];
      if (plate != null && (plateMilestones[unit]?.plates ?? 0) < plate.plates) {
        plateMilestones[unit] = plate;
      }
    }
    const pr = repPrOf(lift, year);
    if (pr != null && (repPr == null || pr.evidence.weightLb > repPr.evidence.weightLb)) {
      repPr = pr;
    }
  }
  let topExercise: IRecapFacts["topExercise"];
  fold.exerciseSets.forEach(({ exercise, sets }) => {
    if (topExercise == null || sets > topExercise.sets) {
      topExercise = { exercise, sets, share: fold.sets > 0 ? sets / fold.sets : 0 };
    }
  });
  return {
    definitionId: fold.definition.id,
    rulesVersion: fold.definition.rulesVersion,
    byYear: fold.byYear,
    timeByYear: fold.timeByYear,
    weekOrdinals: Array.from(fold.weeks).sort((a, b) => a - b),
    activeMinutes: fold.activeMinutes,
    restMinutes: fold.restMinutes,
    timestampShare: fold.sets > 0 ? fold.setsWithTimestamp / fold.sets : 0,
    hourCounts: fold.hourCounts,
    dayCounts: fold.dayCounts,
    weekdayWeeks: fold.weekdayWeeks.map((s) => s.size),
    lifts,
    programs: Array.from(fold.programWeeks.entries())
      .map(([name, weeks]) => ({ name, weeks: weeks.size }))
      .sort((a, b) => b.weeks - a.weeks || a.name.localeCompare(b.name)),
    topExercise,
    groupSets: fold.groupSets,
    repPr,
    plateMilestones,
    longestWorkout: fold.longestWorkout,
    outlierSetsDropped: fold.outlierSetsDropped,
    prs: {
      countByYear: fold.prCountByYear,
      days: fold.prDays,
      best: Array.from(fold.prStates.values())
        .map((s) => (s.weightPr ?? s.e1rmPr)?.pr)
        .filter((pr): pr is IRecapPr => pr != null)
        .sort((a, b) => b.valueLb - b.previousLb - (a.valueLb - a.previousLb)),
    },
  };
}

export function RecapFacts_fold(
  records: IRecapRecord[],
  definition: IRecapDefinition,
  ctx: IRecapContext
): IRecapFacts {
  const fold = RecapFacts_start(records, definition, ctx);
  RecapFacts_step(fold, Infinity, () => 0);
  return RecapFacts_finish(fold);
}
