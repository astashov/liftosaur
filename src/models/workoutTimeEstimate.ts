export interface IWorkoutTimeEstimateSet {
  reps?: number;
  timer?: number;
  setTimer?: number;
  auto?: boolean;
}

export interface IWorkoutTimeEstimateExercise {
  superset?: string;
  isUnilateral?: boolean;
  sets: IWorkoutTimeEstimateSet[];
}

export interface IWorkoutTimeEstimateTimers {
  rest: number;
  superset?: number;
}

const secondsPerRep = 7;
const prepareSeconds = 20;

function setWorkMs(set: IWorkoutTimeEstimateSet, isUnilateral: boolean | undefined): number {
  const prepare = set.auto ? 0 : prepareSeconds;
  const sideWork = set.setTimer != null ? set.setTimer : (set.reps ?? 0) * secondsPerRep;
  const sides = isUnilateral ? 2 : 1;
  return (prepare + sideWork * sides) * 1000;
}

export interface IWorkoutTimeEstimateParts {
  workMs: number;
  restMs: number;
}

export function WorkoutTimeEstimate_dayMs(
  exercises: IWorkoutTimeEstimateExercise[],
  timers: IWorkoutTimeEstimateTimers
): number {
  const parts = WorkoutTimeEstimate_dayParts(exercises, timers);
  return parts.workMs + parts.restMs;
}

export function WorkoutTimeEstimate_dayParts(
  exercises: IWorkoutTimeEstimateExercise[],
  timers: IWorkoutTimeEstimateTimers
): IWorkoutTimeEstimateParts {
  let workMs = 0;
  let restMs = 0;
  for (const exercise of exercises) {
    const rest = defaultRest(exercise, timers);
    for (const set of exercise.sets) {
      workMs += setWorkMs(set, exercise.isUnilateral);
      restMs += (set.timer ?? rest) * 1000;
    }
  }
  return { workMs, restMs };
}

// Mirrors the rest Progress_startTimer starts after each set, so the estimate matches the workout.
function defaultRest(exercise: IWorkoutTimeEstimateExercise, timers: IWorkoutTimeEstimateTimers): number {
  return exercise.superset != null ? (timers.superset ?? timers.rest) : timers.rest;
}
