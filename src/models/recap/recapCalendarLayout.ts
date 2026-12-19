import { RecapCalendar_daysInYear } from "./recapCalendar";

export interface IRecapCalendarCell {
  x: number;
  y: number;
  r: number;
  count: number;
  litAtMs: number;
}

export interface IRecapCalendarMonth {
  label: string;
  x: number;
  y: number;
  width: number;
}

export interface IRecapCalendarLayout {
  cells: IRecapCalendarCell[];
  months: IRecapCalendarMonth[];
  width: number;
  height: number;
  firstX: number;
  firstY: number;
  total: number;
}

export interface IRecapCalendarDot {
  x: number;
  y: number;
  r: number;
  lit: boolean;
  near: number;
  glow: number;
}

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const COLUMNS = 6;
const COLUMN_GAP = 7;
const ROW_GAP = 12;
const LABEL_HEIGHT = 15;
const CELL_GAP = 1.5;
const WEEK_ROWS = 6;

export const RecapCalendarLayout_timing = { startScale: 30, holdMs: 400, zoomMs: 1400, sweepMs: 700, popMs: 400 };

export function RecapCalendarLayout_endMs(): number {
  const t = RecapCalendarLayout_timing;
  return t.holdMs + t.zoomMs + t.sweepMs + t.popMs;
}

export function RecapCalendarLayout_labelsAtMs(): number {
  const t = RecapCalendarLayout_timing;
  return t.holdMs + t.zoomMs * 0.82;
}

function easeInOut(u: number): number {
  "worklet";
  return u < 0.5 ? 16 * Math.pow(u, 5) : 1 - Math.pow(-2 * u + 2, 5) / 2;
}

function invertEaseInOut(e: number): number {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (easeInOut(mid) < e) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return hi;
}

function litTimes(trainedCount: number): number[] {
  const { holdMs, zoomMs } = RecapCalendarLayout_timing;
  const times = [0];
  for (let k = 1; k < trainedCount; k++) {
    const fraction = (k + 0.5) / trainedCount;
    const e = Math.min(1, 0.02 + 0.9 * fraction);
    times.push(holdMs + invertEaseInOut(e) * zoomMs);
  }
  return times;
}

export function RecapCalendarLayout_build(year: number, dayCounts: number[], width: number): IRecapCalendarLayout {
  const monthWidth = (width - (COLUMNS - 1) * COLUMN_GAP) / COLUMNS;
  const cellSize = (monthWidth - 6 * CELL_GAP) / 7;
  const monthHeight = LABEL_HEIGHT + WEEK_ROWS * cellSize + (WEEK_ROWS - 1) * CELL_GAP;
  const cells: IRecapCalendarCell[] = [];
  const months: IRecapCalendarMonth[] = [];
  const days = RecapCalendar_daysInYear(year);
  let dayOfYear = 0;
  for (let month = 0; month < 12; month++) {
    const left = (month % COLUMNS) * (monthWidth + COLUMN_GAP);
    const top = Math.floor(month / COLUMNS) * (monthHeight + ROW_GAP);
    months.push({ label: MONTHS[month], x: left, y: top, width: monthWidth });
    const lead = (new Date(Date.UTC(year, month, 1)).getUTCDay() + 6) % 7;
    const length = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    for (let day = 0; day < length && dayOfYear < days; day++, dayOfYear++) {
      const slot = lead + day;
      cells.push({
        x: left + (slot % 7) * (cellSize + CELL_GAP) + cellSize / 2,
        y: top + LABEL_HEIGHT + Math.floor(slot / 7) * (cellSize + CELL_GAP) + cellSize / 2,
        r: cellSize / 2,
        count: dayCounts[dayOfYear] ?? 0,
        litAtMs: Infinity,
      });
    }
  }
  const trained = cells.filter((c) => c.count > 0);
  const times = litTimes(trained.length);
  trained.forEach((c, i) => {
    c.litAtMs = times[i];
  });
  const first = trained[0] ?? cells[0];
  return {
    cells,
    months,
    width,
    height: 2 * monthHeight + ROW_GAP,
    firstX: first.x,
    firstY: first.y,
    total: trained.reduce((sum, c) => sum + c.count, 0),
  };
}

export function RecapCalendarLayout_countAt(layout: IRecapCalendarLayout, elapsedMs: number): number {
  let sum = 0;
  for (const cell of layout.cells) {
    if (cell.litAtMs <= elapsedMs) {
      sum += cell.count;
    }
  }
  return sum;
}

export function RecapCalendarLayout_doneAtMs(): number {
  const t = RecapCalendarLayout_timing;
  return t.holdMs + t.zoomMs;
}

export interface IRecapCalendarView {
  scale: number;
  focusX: number;
  focusY: number;
  sweepX: number;
}

export function RecapCalendarLayout_view(
  elapsedMs: number,
  centerX: number,
  centerY: number,
  firstX: number,
  firstY: number,
  canvasWidth: number
): IRecapCalendarView {
  "worklet";
  const { startScale, holdMs, zoomMs, sweepMs } = RecapCalendarLayout_timing;
  const u = Math.min(1, Math.max(0, (elapsedMs - holdMs) / zoomMs));
  const e = easeInOut(u);
  const sweepU = (elapsedMs - holdMs - zoomMs) / sweepMs;
  return {
    scale: Math.pow(startScale, 1 - e),
    focusX: centerX + (firstX - centerX) * e,
    focusY: centerY + (firstY - centerY) * e,
    sweepX: sweepU >= 0 ? sweepU * (canvasWidth + 120) - 60 : -1e9,
  };
}

export function RecapCalendarLayout_dot(
  x: number,
  y: number,
  r: number,
  litAtMs: number,
  elapsedMs: number,
  firstX: number,
  firstY: number,
  view: IRecapCalendarView
): IRecapCalendarDot {
  "worklet";
  const { popMs } = RecapCalendarLayout_timing;
  const px = view.focusX + view.scale * (x - firstX);
  const py = view.focusY + view.scale * (y - firstY);
  let radius = r * view.scale * 0.92;
  if (elapsedMs < litAtMs) {
    return { x: px, y: py, r: radius, lit: false, near: 0, glow: 0 };
  }
  const age = elapsedMs - litAtMs;
  const pop = age >= popMs ? 1 : 1 + 1.4 * Math.sin((age / popMs) * Math.PI) * (1 - age / popMs);
  const near = Math.max(0, 1 - Math.abs(px - view.sweepX) / 50);
  radius *= pop * (1 + 0.35 * near);
  const young = age < popMs * 1.5 ? 14 * (1 - age / (popMs * 1.5)) : 0;
  return { x: px, y: py, r: radius, lit: true, near, glow: Math.max(young, 10 * near) };
}

export function RecapCalendarLayout_busiestMonth(
  year: number,
  dayCounts: number[]
): { name: string; count: number } | undefined {
  const byMonth = Array(12).fill(0);
  let dayOfYear = 0;
  for (let month = 0; month < 12; month++) {
    const length = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    for (let day = 0; day < length; day++, dayOfYear++) {
      byMonth[month] += dayCounts[dayOfYear] ?? 0;
    }
  }
  let best = -1;
  for (let month = 0; month < 12; month++) {
    if (byMonth[month] > 0 && (best < 0 || byMonth[month] > byMonth[best])) {
      best = month;
    }
  }
  return best < 0 ? undefined : { name: MONTH_NAMES[best], count: byMonth[best] };
}
