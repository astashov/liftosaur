import * as v from "valibot";
import { ILimitedUserDao } from "../dao/userDao";
import { IDI } from "../utils/di";
import {
  ApiV1_discardWorkout,
  ApiV1_finishWorkout,
  ApiV1_getCurrentWorkout,
  ApiV1_startWorkout,
  ApiV1_writeSets,
  IApiWorkoutContext,
  IWorkoutEntry,
  IWorkoutPayload,
  IWorkoutSet,
} from "../utils/apiv1Workout";
import { IApiResult, err, issuesToMessage, ok, parseTimestamp } from "../utils/apiv1Common";

const YEAR_MS = 366 * 24 * 60 * 60 * 1000;
const MAX_RPE = 10;

// Assistants often send numbers as strings.
const VNumber = v.union([v.number(), v.pipe(v.string(), v.trim(), v.decimal(), v.transform(Number))]);
const VEffort = v.pipe(
  VNumber,
  v.check((value) => value >= 0 && value <= MAX_RPE && value % 0.5 === 0, "Expected 0 to 10 in steps of 0.5")
);

// Strict, because a dropped key loses data without an error: { "weigth": "100lb" } would log the target weight.
const VCompleted = v.pipe(
  v.strictObject({
    reps: v.optional(VNumber),
    repsLeft: v.optional(VNumber),
    weight: v.optional(v.string()),
    rpe: v.optional(VEffort),
    rir: v.optional(VEffort),
    setTimer: v.optional(VNumber),
    setTimerLeft: v.optional(VNumber),
    userVars: v.optional(v.record(v.string(), v.union([v.number(), v.string()]))),
  }),
  v.check(({ rpe, rir }) => rpe == null || rir == null, "Send rpe or rir, not both"),
  v.transform(({ rir, ...rest }) => (rir == null ? rest : { ...rest, rpe: MAX_RPE - rir }))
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

const SETS_EXAMPLE = '[{"setId": "qwertz", "completed": {"reps": 8, "weight": "135lb", "rir": 2}}]';

type IFilled<T> = { [K in keyof T]?: NonNullable<T[K]> };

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

function pastTimeArg(args: Record<string, unknown>, name: string): IApiResult<number | undefined> {
  if (args[name] == null || args[name] === "") {
    return ok(undefined);
  }
  const time = parseTimestamp(args[name]);
  if (time == null) {
    return err(400, "invalid_input", `Invalid '${name}'. Use an ISO 8601 date like "2026-03-01T18:30:00Z"`);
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

function setsArg(raw: unknown): IApiResult<v.InferOutput<typeof VSets>> {
  let value = raw;
  if (typeof raw === "string") {
    try {
      value = JSON.parse(raw);
    } catch {
      return err(400, "invalid_input", `'sets' must be a JSON array like ${SETS_EXAMPLE}`);
    }
  }
  const parsed = v.safeParse(VSets, value);
  return parsed.success
    ? ok(parsed.output)
    : err(400, "invalid_input", `Invalid 'sets'. ${issuesToMessage(parsed.issues)}. Expected ${SETS_EXAMPLE}`);
}

export async function LiveWorkoutTools_start(
  args: Record<string, unknown>,
  userId: string,
  user: ILimitedUserDao,
  apiCtx: IApiWorkoutContext,
  di: IDI
): Promise<IApiResult<{ resumed: boolean; workout: ILiveWorkout }>> {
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

export async function LiveWorkoutTools_logSets(
  args: Record<string, unknown>,
  userId: string,
  user: ILimitedUserDao,
  apiCtx: IApiWorkoutContext,
  di: IDI
): Promise<IApiResult<{ workout: ILiveWorkout }>> {
  const sets = setsArg(args.sets);
  if (!sets.success) {
    return sets;
  }
  const result = await ApiV1_writeSets(userId, user, { sets: sets.data }, apiCtx, di);
  if (!result.success) {
    return result;
  }
  const setIds = sets.data.map((set) => set.setId);
  return ok({ workout: LiveWorkoutTools_toLiveWorkout(result.data.workout, setIds) });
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
  const input = { startTime: startTime.data, endTime: endTime.data, notes: args.notes ?? undefined };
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
