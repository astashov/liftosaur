import { Effort_name } from "../models/effort";
import { IEffortScale, ISet } from "../types";
import { n } from "./math";
import { TimeUtils_formatMMSS } from "./time";

export interface IWorkoutSetResultColumn {
  label: string;
  widestText: string;
  hasTime: boolean;
}

function widest(texts: string[]): string {
  return texts.reduce((memo, text) => (text.length > memo.length ? text : memo), "");
}

// RIR mode keeps the column before the first rating, so logging a set doesn't shift the fields under the thumb.
export function WorkoutSetResultColumn_build(
  sets: ISet[],
  warmupSets: ISet[],
  scale: IEffortScale
): IWorkoutSetResultColumn {
  const allSets = [...sets, ...warmupSets];
  const rpes = allSets.flatMap((s) => (s.completedRpe != null ? [`@${n(s.completedRpe)}`] : []));
  const times = allSets.flatMap((s) =>
    s.completedSetTimer != null ? [TimeUtils_formatMMSS(s.completedSetTimer * 1000)] : []
  );
  const hasEffort = rpes.length > 0 || (scale === "rir" && sets.some((s) => s.setTimer == null));
  const hasTime = times.length > 0;
  if (!hasEffort && !hasTime) {
    return { label: Effort_name(scale), widestText: "", hasTime };
  }
  const label = [...(hasEffort ? [Effort_name(scale)] : []), ...(hasTime ? ["Time"] : [])].join("/");
  return { label, widestText: widest([label, ...(scale === "rir" ? [] : rpes), ...times]), hasTime };
}
