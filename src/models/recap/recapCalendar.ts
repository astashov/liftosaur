import { IRecapLocalTime } from "./recapTypes";

const DAY_MS = 24 * 60 * 60 * 1000;
const EPOCH_DAY_TO_MONDAY_WEEK = 3;

function build(year: number, month: number, day: number, weekday: number, hour: number): IRecapLocalTime {
  const dayNumber = Math.round(Date.UTC(year, month, day) / DAY_MS);
  const daysSinceMonday = (weekday + 6) % 7;
  const weekOrdinal = Math.floor((dayNumber - daysSinceMonday + EPOCH_DAY_TO_MONDAY_WEEK) / 7);
  const dayOfYear = dayNumber - Math.round(Date.UTC(year, 0, 1) / DAY_MS);
  return { year, weekOrdinal, weekday, hour, dayOfYear };
}

export function RecapCalendar_daysInYear(year: number): number {
  return Math.round((Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / DAY_MS);
}

export function RecapCalendar_firstWeekOrdinal(year: number): number {
  return build(year, 0, 1, new Date(Date.UTC(year, 0, 1)).getUTCDay(), 0).weekOrdinal;
}

export function RecapCalendar_weekMonday(year: number, weekIndex: number): Date {
  const jan1Weekday = new Date(Date.UTC(year, 0, 1)).getUTCDay();
  return new Date(Date.UTC(year, 0, 1 - ((jan1Weekday + 6) % 7) + weekIndex * 7));
}

export function RecapCalendar_local(): (ts: number) => IRecapLocalTime {
  return (ts) => {
    const d = new Date(ts);
    return build(d.getFullYear(), d.getMonth(), d.getDate(), d.getDay(), d.getHours());
  };
}

export function RecapCalendar_utc(): (ts: number) => IRecapLocalTime {
  return (ts) => {
    const d = new Date(ts);
    return build(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), d.getUTCDay(), d.getUTCHours());
  };
}
