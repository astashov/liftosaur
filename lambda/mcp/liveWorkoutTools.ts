import * as v from "valibot";
import { ILimitedUserDao } from "../dao/userDao";
import { Exercise_getIsUnilateral, Exercise_resolveNameAndEquipment, Exercise_toKey } from "../../src/models/exercise";
import { IHistoryRecord, IIntervals, ISettings } from "../../src/types";
import { IDI } from "../utils/di";
import {
  ApiV1_discardWorkout,
  ApiV1_finishWorkout,
  ApiV1_getCurrentWorkout,
  ApiV1_removeWorkoutEntry,
  ApiV1_startWorkout,
  ApiV1_writeSets,
  ApiV1_writeWorkoutEntry,
  IApiWorkoutContext,
  IWorkoutEntry,
  IWorkoutPayload,
  IWorkoutSet,
} from "../utils/apiv1Workout";
import { ApiV1_parseExerciseKey } from "../utils/apiv1ExerciseData";
import { IApiResult, err, issuesToMessage, ok, parseTimestamp } from "../utils/apiv1Common";

type IFilled<T> = { [K in keyof T]?: NonNullable<T[K]> };

const YEAR_MS = 366 * 24 * 60 * 60 * 1000;
const MAX_RPE = 10;
const TIME_OFFSET = /(Z|[+-]\d{2}:?\d{2})$/i;
const START_ARGS = ["programId", "week", "dayInWeek", "startTime"];

// Assistants often send numbers as strings.
const VNumber = v.union([v.number(), v.pipe(v.string(), v.trim(), v.decimal(), v.transform(Number))]);
const VCount = v.pipe(VNumber, v.integer(), v.minValue(0));
const VSeconds = v.pipe(VNumber, v.minValue(0));
const VEffort = v.pipe(
  VNumber,
  v.check((value) => value >= 0 && value <= MAX_RPE && value % 0.5 === 0, "Expected 0 to 10 in steps of 0.5")
);

// Strict, because a dropped key loses data without an error: { "weigth": "100lb" } would log the target weight.
const VCompleted = v.pipe(
  v.strictObject({
    reps: v.nullish(VCount),
    repsLeft: v.nullish(VCount),
    weight: v.nullish(v.string()),
    rpe: v.nullish(VEffort),
    rir: v.nullish(VEffort),
    setTimer: v.nullish(VSeconds),
    setTimerLeft: v.nullish(VSeconds),
    userVars: v.nullish(v.record(v.string(), v.union([v.number(), v.string()]))),
  }),
  v.check(({ rpe, rir }) => rpe == null || rir == null, "Send rpe or rir, not both"),
  v.transform(({ rir, ...rest }) => withoutNulls(rir == null ? rest : { ...rest, rpe: MAX_RPE - rir }))
);

const VSets = v.pipe(
  v.array(
    v.strictObject({
      setId: v.string(),
      entryId: v.optional(v.string()),
      append: v.optional(v.boolean()),
      completed: v.nullable(VCompleted),
    })
  ),
  v.minLength(1)
);

type ISetWrites = v.InferOutput<typeof VSets>;

const VNewSets = v.array(
  v.pipe(v.strictObject({ reps: v.nullish(VCount), weight: v.nullish(v.string()) }), v.transform(withoutNulls))
);

const NEW_SETS_EXAMPLE = '[{"reps": 10, "weight": "40lb"}, {"reps": 10}]';
const SETS_EXAMPLE = '[{"setId": "qwertz", "completed": {"reps": 8, "weight": "135lb", "rir": 2}}]';

interface ILiveSet extends Omit<IFilled<IWorkoutSet>, "completed"> {
  completed?: IFilled<IWorkoutSet["completed"] & {}>;
}

interface ILiveEntry extends Omit<IFilled<IWorkoutEntry>, "sets" | "warmupSets"> {
  warmupSets?: ILiveSet[];
  sets: ILiveSet[];
}

interface ILiveWorkout extends Omit<IWorkoutPayload, "entries"> {
  completedSets: number;
  totalSets: number;
  entries: ILiveEntry[];
}

function withoutNulls<T extends object>(value: T): IFilled<T> {
  return Object.fromEntries(Object.entries(value).filter(([, x]) => x != null)) as IFilled<T>;
}

function withoutBlanks<T extends object>(value: T): IFilled<T> {
  const isBlank = (x: unknown): boolean => x == null || x === false || (Array.isArray(x) && x.length === 0);
  return Object.fromEntries(Object.entries(value).filter(([, x]) => !isBlank(x))) as IFilled<T>;
}

function isLoadingClearFromWeight({ plates, loading }: IWorkoutSet): boolean {
  if (loading == null || !loading.exact) {
    return false;
  }
  const { instruction } = loading;
  return plates.length > 0 || (instruction.type === "fixed" && instruction.addOn.length === 0);
}

function toLiveSet(source: IWorkoutSet): ILiveSet {
  const { index: _index, isWarmup: _isWarmup, completed, ...set } = source;
  return {
    ...withoutBlanks({
      ...set,
      originalWeight: set.originalWeight !== set.weight ? set.originalWeight : null,
      loading: isLoadingClearFromWeight(source) ? null : set.loading,
    }),
    ...(completed != null ? { completed: withoutBlanks(completed) } : {}),
  };
}

function toLiveEntry({ imageUrl: _imageUrl, warmupSets, sets, ...entry }: IWorkoutEntry): ILiveEntry {
  return {
    ...withoutBlanks(entry),
    ...(warmupSets.length > 0 ? { warmupSets: warmupSets.map(toLiveSet) } : {}),
    sets: sets.map(toLiveSet),
  };
}

// The REST payload repeats every empty field on every set. Assistants read the whole reply on each call.
export function LiveWorkoutTools_toLiveWorkout(workout: IWorkoutPayload, setIds?: string[]): ILiveWorkout {
  const allSets = workout.entries.flatMap((entry) => entry.sets);
  const entries =
    setIds == null
      ? workout.entries
      : workout.entries.filter((entry) =>
          [...entry.warmupSets, ...entry.sets].some((set) => setIds.includes(set.setId))
        );
  return {
    ...workout,
    completedSets: allSets.filter((set) => set.completed != null).length,
    totalSets: allSets.length,
    entries: entries.map(toLiveEntry),
  };
}

function liveResult(result: IApiResult<{ workout: IWorkoutPayload }>): IApiResult<{ workout: ILiveWorkout }> {
  return result.success ? ok({ workout: LiveWorkoutTools_toLiveWorkout(result.data.workout) }) : result;
}

function pastTimeArg(args: Record<string, unknown>, name: string): IApiResult<number | undefined> {
  if (args[name] == null || args[name] === "") {
    return ok(undefined);
  }
  const time = parseTimestamp(args[name]);
  const isLocalTime = typeof args[name] === "string" && args[name].includes("T") && !TIME_OFFSET.test(args[name]);
  if (time == null || isLocalTime) {
    return err(
      400,
      "invalid_input",
      `Invalid '${name}'. Use an ISO 8601 date with the user's time offset, like "2026-03-01T18:30:00-08:00"`
    );
  }
  const now = Date.now();
  if (time > now || time < now - YEAR_MS) {
    return err(400, "invalid_input", `'${name}' must be in the last year and not in the future`);
  }
  return ok(time);
}

function numberArg(args: Record<string, unknown>, name: string): IApiResult<number | undefined> {
  if (args[name] == null || args[name] === "") {
    return ok(undefined);
  }
  const parsed = v.safeParse(VNumber, args[name]);
  return parsed.success ? ok(parsed.output) : err(400, "invalid_input", `'${name}' must be a number`);
}

function startTimeIdArg(args: Record<string, unknown>): IApiResult<number> {
  const startTime = numberArg(args, "startTime");
  return startTime.success && startTime.data != null
    ? ok(startTime.data)
    : err(
        400,
        "invalid_input",
        "'startTime' is required and says which workout. Copy the number from get_current_workout"
      );
}

function setsArg<T>(
  raw: unknown,
  schema: v.BaseSchema<unknown, T, v.BaseIssue<unknown>>,
  example: string
): IApiResult<T> {
  let value = raw;
  if (typeof raw === "string") {
    try {
      value = JSON.parse(raw);
    } catch {
      return err(400, "invalid_input", `'sets' must be a JSON array like ${example}`);
    }
  }
  const parsed = v.safeParse(schema, value);
  return parsed.success
    ? ok(parsed.output)
    : err(400, "invalid_input", `Invalid 'sets'. ${issuesToMessage(parsed.issues)}. Expected ${example}`);
}

function exerciseIdArg(args: Record<string, unknown>, settings: ISettings): IApiResult<string | undefined> {
  const name = typeof args.exercise === "string" ? args.exercise.trim() : "";
  if (name === "") {
    return ok(undefined);
  }
  const resolved = Exercise_resolveNameAndEquipment(name, settings.exercises);
  if (resolved != null) {
    return ok(Exercise_toKey(resolved.exercise));
  }
  return ApiV1_parseExerciseKey(settings, name).success
    ? ok(name)
    : err(
        400,
        "invalid_input",
        `No exercise is named '${name}'. Use a name from list_exercises, like "Bench Press, Dumbbell", or from list_custom_exercises`
      );
}

function indexArg(args: Record<string, unknown>): IApiResult<number | undefined> {
  const position = numberArg(args, "position");
  if (!position.success || position.data == null) {
    return position;
  }
  return position.data >= 1 && Number.isInteger(position.data)
    ? ok(position.data - 1)
    : err(400, "invalid_input", "'position' must be a whole number, starting at 1 for the first exercise");
}

export async function LiveWorkoutTools_start(
  args: Record<string, unknown>,
  userId: string,
  user: ILimitedUserDao,
  apiCtx: IApiWorkoutContext,
  di: IDI
): Promise<IApiResult<{ resumed: boolean; workout: ILiveWorkout }>> {
  const unknownArg = Object.keys(args).find((name) => !START_ARGS.includes(name));
  if (unknownArg != null) {
    return err(400, "invalid_input", `Unknown argument '${unknownArg}'. Expected ${START_ARGS.join(", ")}`);
  }
  const week = numberArg(args, "week");
  const dayInWeek = numberArg(args, "dayInWeek");
  const startTime = pastTimeArg(args, "startTime");
  if (!week.success) {
    return week;
  }
  if (!dayInWeek.success) {
    return dayInWeek;
  }
  if (!startTime.success) {
    return startTime;
  }
  const hasProgramId = typeof args.programId === "string" && args.programId !== "" && args.programId !== "current";
  const live = user.storage.progress?.[0];
  const result = await ApiV1_startWorkout(
    userId,
    user,
    {
      programId: hasProgramId ? args.programId : undefined,
      week: week.data,
      dayInWeek: dayInWeek.data,
      startTime: startTime.data,
    },
    apiCtx,
    di
  );
  if (!result.success) {
    return result;
  }
  return ok({ resumed: live != null, workout: LiveWorkoutTools_toLiveWorkout(result.data.workout) });
}

export async function LiveWorkoutTools_getCurrent(
  userId: string,
  user: ILimitedUserDao,
  di: IDI
): Promise<IApiResult<{ workout: ILiveWorkout | null }>> {
  const result = await ApiV1_getCurrentWorkout(userId, user, di);
  if (!result.success) {
    return result;
  }
  const workout = result.data.workout;
  return ok({ workout: workout != null ? LiveWorkoutTools_toLiveWorkout(workout) : null });
}

function setWithMissingSide(progress: IHistoryRecord, settings: ISettings, writes: ISetWrites): string | undefined {
  const isUnilateral = (write: ISetWrites[number]): boolean => {
    const entry = progress.entries.find(
      (e) => e.id === write.entryId || [...e.warmupSets, ...e.sets].some((set) => set.id === write.setId)
    );
    return entry != null && Exercise_getIsUnilateral(entry.exercise, settings);
  };
  return writes.find(
    (write) => (write.completed?.reps == null) !== (write.completed?.repsLeft == null) && isUnilateral(write)
  )?.setId;
}

export async function LiveWorkoutTools_logSets(
  args: Record<string, unknown>,
  userId: string,
  user: ILimitedUserDao,
  apiCtx: IApiWorkoutContext,
  di: IDI
): Promise<IApiResult<{ workout: ILiveWorkout }>> {
  const sets = setsArg(args.sets, VSets, SETS_EXAMPLE);
  if (!sets.success) {
    return sets;
  }
  const live = user.storage.progress?.[0];
  const oneSided = live != null ? setWithMissingSide(live, user.storage.settings, sets.data) : undefined;
  if (oneSided != null) {
    return err(
      400,
      "missing_set_input",
      `Set '${oneSided}' is done once per side. Send both completed.reps (right) and completed.repsLeft (left)`
    );
  }
  const result = await ApiV1_writeSets(userId, user, { sets: sets.data }, apiCtx, di);
  if (!result.success) {
    return result;
  }
  const setIds = sets.data.map((set) => set.setId);
  return ok({ workout: LiveWorkoutTools_toLiveWorkout(result.data.workout, setIds) });
}

export async function LiveWorkoutTools_addExercise(
  args: Record<string, unknown>,
  userId: string,
  user: ILimitedUserDao,
  apiCtx: IApiWorkoutContext,
  di: IDI
): Promise<IApiResult<{ workout: ILiveWorkout }>> {
  const exerciseId = exerciseIdArg(args, user.storage.settings);
  if (!exerciseId.success) {
    return exerciseId;
  }
  if (exerciseId.data == null) {
    return err(400, "invalid_input", "'exercise' is required. Use a name from list_exercises or list_custom_exercises");
  }
  const index = indexArg(args);
  if (!index.success) {
    return index;
  }
  const sets = args.sets != null ? setsArg(args.sets, VNewSets, NEW_SETS_EXAMPLE) : ok(undefined);
  if (!sets.success) {
    return sets;
  }
  const write = {
    entryId: args.entryId,
    append: true,
    exerciseId: exerciseId.data,
    sets: sets.data,
    index: index.data,
  };
  return liveResult(await ApiV1_writeWorkoutEntry(userId, user, write, apiCtx, di));
}

export async function LiveWorkoutTools_updateExercise(
  args: Record<string, unknown>,
  userId: string,
  user: ILimitedUserDao,
  apiCtx: IApiWorkoutContext,
  di: IDI
): Promise<IApiResult<{ workout: ILiveWorkout }>> {
  const index = indexArg(args);
  if (!index.success) {
    return index;
  }
  const exerciseId = exerciseIdArg(args, user.storage.settings);
  if (!exerciseId.success) {
    return exerciseId;
  }
  if (exerciseId.data == null && index.data == null) {
    return err(400, "invalid_input", "Send 'exercise' to swap the exercise, or 'position' to move it");
  }
  const write = { entryId: args.entryId, exerciseId: exerciseId.data, index: index.data };
  return liveResult(await ApiV1_writeWorkoutEntry(userId, user, write, apiCtx, di));
}

export async function LiveWorkoutTools_removeExercise(
  args: Record<string, unknown>,
  userId: string,
  user: ILimitedUserDao,
  apiCtx: IApiWorkoutContext,
  di: IDI
): Promise<IApiResult<{ workout: ILiveWorkout }>> {
  return liveResult(await ApiV1_removeWorkoutEntry(userId, user, { entryId: args.entryId }, apiCtx, di));
}

// The first interval starts when the first set is logged, so a workout that is logged afterwards has only intervals
// from after its end.
function intervalsUntil(live: IHistoryRecord, endTime: number): IIntervals {
  const closed = (live.intervals ?? [])
    .filter(([start]) => start < endTime)
    .map<[number, number]>(([start, end]) => [start, Math.min(end ?? endTime, endTime)]);
  const firstEnd = closed[0]?.[1] ?? endTime;
  return [[live.startTime, firstEnd], ...closed.slice(1)];
}

export async function LiveWorkoutTools_finish(
  args: Record<string, unknown>,
  userId: string,
  user: ILimitedUserDao,
  apiCtx: IApiWorkoutContext,
  di: IDI
): Promise<IApiResult<unknown>> {
  const startTime = startTimeIdArg(args);
  if (!startTime.success) {
    return startTime;
  }
  const endTime = pastTimeArg(args, "endTime");
  if (!endTime.success) {
    return endTime;
  }
  if (endTime.data != null && endTime.data < startTime.data) {
    return err(400, "invalid_input", "'endTime' is before the workout started");
  }
  const live = user.storage.progress?.[0];
  if (live != null && live.startTime !== startTime.data) {
    return err(
      409,
      "workout_mismatch",
      `The workout in progress is '${live.dayName}' with startTime ${live.startTime}, not ${startTime.data}`
    );
  }
  const input = {
    startTime: startTime.data,
    endTime: endTime.data,
    intervals: live != null && endTime.data != null ? intervalsUntil(live, endTime.data) : undefined,
    notes: args.notes ?? undefined,
  };
  return ApiV1_finishWorkout(userId, user, input, apiCtx, di);
}

export async function LiveWorkoutTools_discard(
  args: Record<string, unknown>,
  userId: string,
  user: ILimitedUserDao,
  apiCtx: IApiWorkoutContext,
  di: IDI
): Promise<IApiResult<unknown>> {
  const startTime = startTimeIdArg(args);
  return startTime.success ? ApiV1_discardWorkout(userId, user, { startTime: startTime.data }, apiCtx, di) : startTime;
}
