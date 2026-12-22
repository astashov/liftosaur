import { IExerciseType, IUnit, IWeight } from "../../types";

export type IRecapBigLift = "squat" | "benchPress" | "deadlift" | "overheadPress";
export type IRecapGroup = "arms" | "legs" | "push" | "pull" | "core";
export type IRecapSplitGroup = Exclude<IRecapGroup, "core">;
export type IRecapLifterType = "armDayDino" | "legDayLegend" | "pushPro" | "pullMachine" | "balancedBeast";
export type IRecapRarity = "standard" | "rare" | "legendary";
export type IRecapPercentileMetric = "workouts" | "streakWeeks" | "tonnageLb" | "weeks";

export interface IRecapSet {
  completedReps?: number;
  completedRepsLeft?: number;
  isUnilateral?: boolean;
  completedWeight?: IWeight;
  weight?: IWeight;
  timestamp?: number;
  isCompleted?: boolean;
  completedRpe?: number;
  rpe?: number;
}

export interface IRecapEntry {
  exercise: IExerciseType;
  sets: IRecapSet[];
}

export interface IRecapRecord {
  id: number;
  startTime: number;
  endTime?: number;
  programName?: string;
  entries: IRecapEntry[];
}

export interface IRecapLocalTime {
  year: number;
  weekOrdinal: number;
  weekday: number;
  hour: number;
  dayOfYear: number;
}

export interface IRecapContext {
  localTime: (ts: number) => IRecapLocalTime;
  groupsOf: (exercise: IExerciseType) => IRecapGroup[] | undefined;
  oneRepMaxLb?: (lb: number, reps: number, rpe: number | undefined) => number;
  restTimerSeconds?: number;
}

export interface IRecapWorkoutTime {
  minutes: number | undefined;
  restMinutes: number;
  hasSetTimes: boolean;
  isEstimated: boolean;
}

export interface IRecapRank {
  value: number;
  belowPercent: number;
}

export interface IRecapCutoffs {
  scannedAt: string;
  cohort: string;
  sampleSize: number;
  top10: Record<IRecapPercentileMetric, number>;
  rarity: { rareWorkouts: number; legendaryWorkouts: number };
  workoutMinutes: IRecapRank[];
  liftGrowth: Record<IRecapBigLift, IRecapRank[]>;
}

export interface IRecapDefinition {
  id: string;
  year: number;
  rulesVersion: number;
  showFrom: number;
  showUntil: number;
  outlierRatio?: number;
  lifterTypeCutoffs: Record<IRecapSplitGroup, number>;
  cutoffs: IRecapCutoffs;
}

export interface IRecapEvidence {
  recordId: number;
  date: number;
  weightLb: number;
  reps: number;
}

export type IRecapRecordLabel = { kind: "ever" } | { kind: "since"; year: number } | { kind: "vsLastYear" };

export interface IRecapLiftFacts {
  sessionsByYear: Record<number, number>;
  heaviest?: IRecapEvidence;
  heaviestByYear: Record<number, number>;
  e1rmByYear: Record<number, number>;
  e1rm5ByYear: Record<number, number>;
}

export interface IRecapPlateMilestone {
  exercise: IExerciseType;
  plates: number;
  evidence: IRecapEvidence;
}

export interface IRecapRepPr {
  exercise: IExerciseType;
  evidence: IRecapEvidence;
  previousBestReps: number;
}

export interface IRecapPr {
  exercise: IExerciseType;
  kind: "weight" | "e1rm";
  weightLb: number;
  reps: number;
  valueLb: number;
  previousLb: number;
  date: number;
}

export interface IRecapPrs {
  countByYear: Record<number, number>;
  days: number[];
  best: IRecapPr[];
}

export interface IRecapYearTime {
  activeMinutes: number;
  restMinutes: number;
  sets: number;
  timedSets: number;
}

export interface IRecapFacts {
  definitionId: string;
  rulesVersion: number;
  byYear: Record<number, { workouts: number; tonnageLb: number }>;
  timeByYear: Record<number, IRecapYearTime>;
  weekOrdinals: number[];
  activeMinutes: number;
  restMinutes: number;
  timestampShare: number;
  hourCounts: number[];
  dayCounts: number[];
  weekdayWeeks: number[];
  lifts: Partial<Record<IRecapBigLift, IRecapLiftFacts>>;
  programs: Array<{ name: string; weeks: number }>;
  topExercise?: { exercise: IExerciseType; sets: number; share: number };
  groupSets: Record<IRecapGroup, number>;
  repPr?: IRecapRepPr;
  prs: IRecapPrs;
  plateMilestones: Partial<Record<IUnit, IRecapPlateMilestone>>;
  longestWorkout?: { recordId: number; date: number; minutes: number };
  outlierSetsDropped: number;
}

export interface IRecapGate {
  rule: string;
  value: string;
  passed: boolean;
}

export type IRecapCard = IRecapCardBody & { gate?: IRecapGate; variant?: string };

type IRecapCardBody =
  | {
      id: "workouts";
      count: number;
      byYear: Array<{ year: number; count: number }>;
      label?: IRecapRecordLabel;
      dayCounts: number[];
    }
  | { id: "streak"; weeks: number; startWeek: number; trainedWeeks: number[] }
  | { id: "comeback"; breakWeeks: number; runWeeks: number }
  | { id: "gymTime"; hours: number; byYear?: Array<{ year: number; hours: number }> }
  | { id: "restTime"; hours: number; byYear?: Array<{ year: number; hours: number; estimated?: boolean }> }
  | { id: "timeOfDay"; fromHour: number; share: number; hourCounts: number[] }
  | { id: "weekday"; weekday: number; share: number }
  | {
      id: "tonnage";
      tonnageLb: number;
      vsLastYearPercent?: number;
      label?: IRecapRecordLabel;
      byYear?: Array<{ year: number; tonnageLb: number }>;
    }
  | {
      id: `lift:${IRecapBigLift}`;
      lift: IRecapBigLift;
      heaviest: IRecapEvidence;
      e1rmByYear: Array<{ year: number; e1rmLb: number }>;
      badge?: IRecapRecordLabel;
      badgeMetric?: "weight" | "e1rm";
    }
  | { id: "liftProgress"; lift: IRecapBigLift; growthPercent: number; betterThanPercent: number }
  | { id: "club"; totalLb: number; clubLb: number; isClose: boolean }
  | { id: "lifterType"; type: IRecapLifterType; shares: Record<IRecapSplitGroup, number> }
  | { id: "programs"; programs: Array<{ name: string; weeks: number }> }
  | { id: "standout"; exercise: IExerciseType; sets: number; share: number }
  | { id: "percentile"; metric: IRecapPercentileMetric; value: number }
  | { id: "plateMilestone"; exercise: IExerciseType; plates: number; unit: IUnit; evidence: IRecapEvidence }
  | { id: "repPr"; exercise: IExerciseType; evidence: IRecapEvidence; previousBestReps: number }
  | {
      id: "prs";
      count: number;
      exercises: number;
      byMonth: number[];
      best: IRecapPr[];
      label?: IRecapRecordLabel;
    }
  | { id: "lifetimeWorkouts"; milestone: number; total: number; crossedDayOfYear?: number }
  | { id: "marathon"; minutes: number; date: number; longerThanPercent: number }
  | {
      id: "summary";
      workouts: number;
      hours: number;
      prs: number;
      sets: number;
      streakWeeks: number;
      lifterType: IRecapLifterType;
    }
  | {
      id: "tradingCard";
      rarity: IRecapRarity;
      lifterType: IRecapLifterType;
      workouts: number;
      level: number;
      hours: number;
      sets: number;
      prs: number;
      top?: { exercise: IExerciseType; sets: number };
      move: IRecapTradingMove;
    };

export type IRecapTradingMove =
  | { kind: "club"; clubLb: number; totalLb: number }
  | { kind: "plates"; exercise: IExerciseType; plates: number }
  | { kind: "repPr"; exercise: IExerciseType; weightLb: number; reps: number }
  | { kind: "progress"; lift: IRecapBigLift; growthPercent: number }
  | { kind: "streak"; weeks: number };
