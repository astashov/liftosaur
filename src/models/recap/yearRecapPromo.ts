import { IHistoryRecord } from "../../types";
import { IRecapDefinition } from "./recapTypes";

const FULL_DECK_WORKOUTS = 10;
const MIN_WORKOUT_MS = 5 * 60 * 1000;

export function YearRecapPromo_bannerHelpKey(definition: IRecapDefinition): string {
  return `recap${definition.id.slice(-2)}-banner`;
}

export function YearRecapPromo_qualifies(history: IHistoryRecord[], definition: IRecapDefinition): boolean {
  let count = 0;
  for (const record of history) {
    const length = record.endTime == null ? 0 : record.endTime - record.startTime;
    const isLongEnough = length <= 0 || length >= MIN_WORKOUT_MS;
    if (isLongEnough && new Date(record.startTime).getFullYear() === definition.year) {
      count += 1;
      if (count >= FULL_DECK_WORKOUTS) {
        return true;
      }
    }
  }
  return false;
}

function isActive(now: number, definition: IRecapDefinition): boolean {
  return now >= definition.showFrom && now < definition.showUntil;
}

export function YearRecapPromo_showSettingsRow(now: number, qualifies: boolean, definition: IRecapDefinition): boolean {
  return qualifies && isActive(now, definition);
}

export const YearRecapPromo_dismissToast = "Still in Me -> Settings until January 15";

export function YearRecapPromo_dismiss(helps: string[], definition: IRecapDefinition): string[] {
  const key = YearRecapPromo_bannerHelpKey(definition);
  return helps.includes(key) ? helps : [...helps, key];
}

export function YearRecapPromo_showBanner(
  now: number,
  qualifies: boolean,
  helps: string[],
  definition: IRecapDefinition
): boolean {
  return (
    YearRecapPromo_showSettingsRow(now, qualifies, definition) &&
    !helps.includes(YearRecapPromo_bannerHelpKey(definition))
  );
}
