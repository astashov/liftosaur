import { IRecapCardView, RecapCardView_number } from "./recapCardView";
import { RecapCalendarLayout_build, RecapCalendarLayout_doneAtMs } from "./recapCalendarLayout";

export type IRecapMotion = "rest" | "play" | "final";
export type IRecapMotionPart = "title" | "big" | "after" | "chip" | "sub" | "art" | "flipHint";
export type IRecapMotionKind = "slam" | "rise" | "fade";

export interface IRecapMotionStep {
  part: IRecapMotionPart;
  kind: IRecapMotionKind;
  delayMs: number;
  durationMs: number;
  blur: number;
}

export interface IRecapCount {
  to: number;
  prefix: string;
  suffix: string;
  delayMs: number;
  durationMs: number;
  steps?: Array<{ atMs: number; value: number }>;
}

const SLAM_MS = 600;
const FADE_MS = 800;
const COUNT_DELAY_MS = 200;
const COUNT_SHORT_MS = 900;
const COUNT_LONG_MS = 1400;
const COUNT_LONG_FROM = 1000;
const SLAM_BLUR = 14;
const RISE_BLUR = 8;

function step(part: IRecapMotionPart, kind: IRecapMotionKind, delayMs: number): IRecapMotionStep {
  return {
    part,
    kind,
    delayMs,
    durationMs: kind === "fade" ? FADE_MS : SLAM_MS,
    blur: kind === "slam" ? SLAM_BLUR : kind === "rise" ? RISE_BLUR : 0,
  };
}

const CALENDAR_SUB_AFTER_MS = 200;
const CALENDAR_ART_AFTER_MS = 0;
const WEEK_GRID_SUB_MS = 1100;
const WEEK_GRID_ART_MS = 1200;
const YEAR_DROP_SUB_AFTER_MS = 150;
const YEAR_DROP_ART_AFTER_MS = YEAR_DROP_SUB_AFTER_MS;
const FLIP_HINT_AFTER_SUB_MS = 500;

function subDelay(view: IRecapCardView, counts: boolean): number {
  if (view.calendar != null) {
    return RecapCalendarLayout_doneAtMs() + CALENDAR_SUB_AFTER_MS;
  }
  if (view.weekGrid != null) {
    return WEEK_GRID_SUB_MS;
  }
  if (view.yearDrop != null) {
    return RecapMotion_digitsLanded(view.yearDrop.length) + YEAR_DROP_SUB_AFTER_MS;
  }
  return counts ? 800 : 500;
}

function artDelay(view: IRecapCardView): number {
  if (view.calendar != null) {
    return RecapCalendarLayout_doneAtMs() + CALENDAR_ART_AFTER_MS;
  }
  if (view.yearDrop != null) {
    return RecapMotion_digitsLanded(view.yearDrop.length) + YEAR_DROP_ART_AFTER_MS;
  }
  return view.weekGrid != null ? WEEK_GRID_ART_MS : 200;
}

export function RecapMotion_schedule(view: IRecapCardView): IRecapMotionStep[] {
  const counts = RecapMotion_count(view) != null;
  const steps = [
    step("title", "slam", 0),
    step("big", "slam", 200),
    step("after", "slam", 200),
    step("chip", "slam", 500),
    step("sub", "rise", subDelay(view, counts)),
    step("art", "fade", artDelay(view)),
    step("flipHint", "fade", subDelay(view, counts) + FLIP_HINT_AFTER_SUB_MS),
  ];
  return counts ? steps.filter((s) => s.part !== "big") : steps;
}

const STAT_TILE_START_MS = 700;
const STAT_TILE_GAP_MS = 150;

export function RecapMotion_statTile(index: number): IRecapMotionStep {
  return step("sub", "rise", STAT_TILE_START_MS + index * STAT_TILE_GAP_MS);
}

export function RecapMotion_stepOf(steps: IRecapMotionStep[], part: IRecapMotionPart): IRecapMotionStep | undefined {
  return steps.find((s) => s.part === part);
}

export function RecapMotion_count(view: IRecapCardView): IRecapCount | undefined {
  if (view.count == null) {
    return undefined;
  }
  const text = RecapCardView_number(view.count);
  const at = view.big.indexOf(text);
  if (at < 0) {
    return undefined;
  }
  const prefix = view.big.slice(0, at);
  const suffix = view.big.slice(at + text.length);
  if (view.calendar != null) {
    const layout = RecapCalendarLayout_build(view.calendar.year, view.calendar.dayCounts, 1);
    const lit = layout.cells.filter((c) => c.count > 0).sort((a, b) => a.litAtMs - b.litAtMs);
    let sum = 0;
    const steps = lit.map((c) => ({ atMs: c.litAtMs, value: (sum += c.count) }));
    return { to: view.count, prefix, suffix, delayMs: 0, durationMs: RecapCalendarLayout_doneAtMs(), steps };
  }
  if (view.weekGrid != null) {
    const cells = view.weekGrid.rows.flatMap((r) => r.cells);
    const steps = cells
      .map((cell, i) => ({ cell, atMs: RecapMotion_weekCell(i).startMs }))
      .filter((c) => c.cell === "streak")
      .map((c, k) => ({ atMs: c.atMs, value: k + 1 }));
    if (steps.length === view.count) {
      const last = steps[steps.length - 1].atMs;
      return { to: view.count, prefix, suffix, delayMs: 0, durationMs: last + 1, steps };
    }
  }
  return {
    to: view.count,
    prefix,
    suffix,
    delayMs: COUNT_DELAY_MS,
    durationMs: view.count > COUNT_LONG_FROM ? COUNT_LONG_MS : COUNT_SHORT_MS,
  };
}

export function RecapMotion_countDone(count: IRecapCount, elapsedMs: number): boolean {
  return elapsedMs >= count.delayMs + count.durationMs;
}

export function RecapMotion_countReached(count: IRecapCount, elapsedMs: number): boolean {
  return valueAt(count, elapsedMs) === count.to;
}

function valueAt(count: IRecapCount, elapsedMs: number): number {
  if (count.steps != null) {
    if (RecapMotion_countDone(count, elapsedMs)) {
      return count.to;
    }
    let value = 0;
    for (const s of count.steps) {
      if (s.atMs <= elapsedMs) {
        value = s.value;
      }
    }
    return value;
  }
  const u = Math.min(1, Math.max(0, (elapsedMs - count.delayMs) / count.durationMs));
  return u === 1 ? count.to : Math.round(count.to * (1 - Math.pow(2, -10 * u)));
}

export function RecapMotion_countText(count: IRecapCount, elapsedMs: number): string {
  return `${count.prefix}${RecapCardView_number(valueAt(count, elapsedMs))}${count.suffix}`;
}

export interface IRecapWindow {
  startMs: number;
  durationMs: number;
}

const WEEK_CELLS = 52;
const WEEK_START_MS = 400;
const WEEK_SPREAD_MS = 1000;
const WEEK_POP_MS = 300;

function invertCubicInOut(y: number): number {
  return y < 0.5 ? Math.cbrt(y / 4) : 1 - Math.cbrt(2 * (1 - y)) / 2;
}

export function RecapMotion_weekCell(index: number): IRecapWindow {
  const share = Math.min(1, index / (WEEK_CELLS - 1));
  return { startMs: WEEK_START_MS + invertCubicInOut(share) * WEEK_SPREAD_MS, durationMs: WEEK_POP_MS };
}

export function RecapMotion_hourBar(index: number): IRecapWindow {
  return { startMs: 300 + index * 25, durationMs: 500 };
}

export const RecapMotion_hourLabels: IRecapWindow = { startMs: 650, durationMs: 600 };

export function RecapMotion_plate(index: number): IRecapWindow {
  return { startMs: 500 + index * 330, durationMs: 420 };
}

const PLATE_IMPACT = 0.47;

export function RecapMotion_plateLanding(index: number): number {
  const slide = RecapMotion_plate(index);
  return slide.startMs + slide.durationMs * PLATE_IMPACT;
}

const DROP_START_MS = 300;
const DROP_GAP_MS = 500;
const DROP_MS = 450;
const DROP_IMPACT = 0.82;
const LANDING_SHAKE = [
  { atMs: 0, x: 0, y: 0 },
  { atMs: 60, x: -3, y: 10 },
  { atMs: 130, x: 3, y: -5 },
  { atMs: 200, x: -1, y: 2 },
  { atMs: 280, x: 0, y: 0 },
];

export function RecapMotion_programDrop(order: number): IRecapWindow {
  return { startMs: DROP_START_MS + order * DROP_GAP_MS, durationMs: DROP_MS };
}

export function RecapMotion_programDropOf(slot: number, count: number): IRecapWindow {
  return RecapMotion_programDrop(count - 1 - slot);
}

export function RecapMotion_programLanding(index: number): number {
  return landingOf(RecapMotion_programDrop(index));
}

function landingOf(drop: IRecapWindow): number {
  return drop.startMs + drop.durationMs * DROP_IMPACT;
}

const DIGIT_START_MS = 250;
const DIGIT_GAP_MS = 300;
const DIGIT_MS = 420;

export function RecapMotion_digitDrop(index: number): IRecapWindow {
  return { startMs: DIGIT_START_MS + index * DIGIT_GAP_MS, durationMs: DIGIT_MS };
}

export function RecapMotion_digitsLanded(digits: number): number {
  return digits > 0 ? landingOf(RecapMotion_digitDrop(digits - 1)) : 0;
}

export function RecapMotion_dropEase(u: number): number {
  if (u < DROP_IMPACT) {
    const v = u / DROP_IMPACT;
    return v * v;
  }
  const after = (u - DROP_IMPACT) / (1 - DROP_IMPACT);
  return 1 - 0.04 * Math.sin(after * Math.PI);
}

const HINT_AFTER_ART_MS = 800;

export function RecapMotion_hintAtMs(view: IRecapCardView): number {
  return artDelay(view) + HINT_AFTER_ART_MS;
}

export function RecapMotion_landings(view: IRecapCardView): number[] {
  if (view.programs != null) {
    return view.programs.cards.map((_, i) => RecapMotion_programLanding(i));
  }
  if (view.yearDrop != null) {
    return view.yearDrop.split("").map((_, i) => landingOf(RecapMotion_digitDrop(i)));
  }
  if (view.plates != null) {
    return Array.from({ length: view.plates }, (_, i) => RecapMotion_plateLanding(i));
  }
  return [];
}

export function RecapMotion_shakeEndMs(landings: number[]): number {
  return landings.length > 0 ? landings[landings.length - 1] + LANDING_SHAKE[LANDING_SHAKE.length - 1].atMs : 0;
}

export function RecapMotion_landingShake(landings: number[]): {
  inputRange: number[];
  outputRange: number[];
  sideRange: number[];
} {
  const inputRange: number[] = [];
  const outputRange: number[] = [];
  const sideRange: number[] = [];
  for (const landing of landings) {
    for (const key of LANDING_SHAKE) {
      inputRange.push(landing + key.atMs);
      outputRange.push(key.y);
      sideRange.push(key.x);
    }
  }
  return inputRange.length > 0
    ? { inputRange, outputRange, sideRange }
    : { inputRange: [0, 1], outputRange: [0, 0], sideRange: [0, 0] };
}

export function RecapMotion_programMore(cards: number): IRecapMotionStep {
  return step("sub", "rise", RecapMotion_programLanding(Math.max(0, cards - 1)) + 200);
}

export const RecapMotion_tradingEntrance: IRecapWindow = { startMs: 250, durationMs: 1200 };

const EASING_SAMPLES = 16;

export function RecapMotion_sampled(
  startMs: number,
  durationMs: number,
  from: number,
  to: number,
  easing: (u: number) => number
): { inputRange: number[]; outputRange: number[] } {
  const inputRange: number[] = [];
  const outputRange: number[] = [];
  for (let k = 0; k <= EASING_SAMPLES; k++) {
    const u = k / EASING_SAMPLES;
    inputRange.push(startMs + u * durationMs);
    outputRange.push(from + (to - from) * easing(u));
  }
  return { inputRange, outputRange };
}

export function RecapMotion_endMs(windows: IRecapWindow[]): number {
  return windows.reduce((end, w) => Math.max(end, w.startMs + w.durationMs), 0);
}
