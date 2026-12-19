import { IExerciseType, IUnit } from "../../types";
import {
  IRecapBigLift,
  IRecapCard,
  IRecapLifterType,
  IRecapPercentileMetric,
  IRecapPr,
  IRecapRarity,
  IRecapRecordLabel,
  IRecapSplitGroup,
  IRecapTradingMove,
} from "./recapTypes";
import { RecapCalendarLayout_busiestMonth } from "./recapCalendarLayout";
import { RecapCalendar_weekMonday } from "./recapCalendar";
import { IRecapArtLabel } from "./recapArtLabel";

const KG_TO_LB = 2.20462;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const PLATE_WORDS = ["", "One plate", "Two plates", "Three plates", "Four plates"];
const PLATE_KG = [0, 60, 100, 140, 180];
const PLATE_LB = [0, 135, 225, 315, 405];

export type IRecapTheme = "deep" | "violet" | "violet7" | "dark" | "gray" | "paper" | "lilac" | "pale" | "orange";

export interface IRecapCardView {
  key: string;
  theme: IRecapTheme;
  title: string;
  big: string;
  bigMaxFont?: number;
  after?: string;
  sub?: string;
  chip?: string;
  count?: number;
  art?: string;
  clip?: { name: string; repeat: boolean };
  plates?: number;
  trading?: IRecapTradingView;
  calendar?: { year: number; dayCounts: number[] };
  weekGrid?: { rows: Array<{ label: string; cells: IRecapWeekCell[] }> };
  hours?: { heights: number[]; peak: boolean[] };
  programs?: { cards: IRecapListCard[]; more?: string };
  stats?: Array<{ value: string; label: string }>;
  egg?: { title: string; prompt: string };
  flip?: { title: string; subtitle?: string; hint: string; bars: IRecapBarView[] };
  debug?: { text: string; passed: boolean };
  artLabel?: IRecapArtLabel;
  yearDrop?: string;
  noShare?: boolean;
  hint?: string;
}

export interface IRecapListCard {
  name: string;
  weeks: string;
  note?: string;
}

export type IRecapWeekCell = "off" | "trained" | "streak";

export interface IRecapBarView {
  label: string;
  value: string;
  height: number;
  current: boolean;
  missing?: boolean;
}

export interface IRecapTradingMoveView {
  cost: number;
  name: string;
  what: string;
  value: string;
}

export interface IRecapTradingView {
  rarity: IRecapRarity;
  name: string;
  level: number;
  art: string;
  line: string;
  workouts: string;
  set: string;
  series: string;
  moves: IRecapTradingMoveView[];
  stats: Array<{ value: string; label: string }>;
  footer: string[];
  tierLine?: string;
}

const LIGHT_THEMES: IRecapTheme[] = ["paper", "lilac", "pale"];

export function RecapCardView_isLight(theme: IRecapTheme): boolean {
  return LIGHT_THEMES.includes(theme);
}

export function RecapCardView_artOf(view: IRecapCardView): string | undefined {
  return view.trading?.art ?? view.art;
}

export interface IRecapViewContext {
  year: number;
  unit: IUnit;
  nameOf: (exercise: IExerciseType) => string;
}

const LIFT_NAMES: Record<IRecapBigLift, string> = {
  squat: "Squat",
  benchPress: "Bench press",
  deadlift: "Deadlift",
  overheadPress: "Overhead press",
};

const LIFTER_TYPES: Record<IRecapLifterType, { name: string; line: string; art: string }> = {
  armDayDino: { name: "Arm Day Dino", line: "Curls are a lifestyle.", art: "flex" },
  legDayLegend: { name: "Leg Day Legend", line: "Never skipped leg day.", art: "legs" },
  pushPro: { name: "Push Pro", line: "Bench, press, dips. Repeat.", art: "push" },
  pullMachine: { name: "Pull Machine", line: "Rows and pull-ups for days.", art: "pull" },
  balancedBeast: { name: "Balanced Beast", line: "Push, pull and legs, all even.", art: "balanced" },
};

const TIMES_OF_DAY: Array<{ untilHour: number; name: string; art: string }> = [
  { untilHour: 10, name: "Early bird", art: "early" },
  { untilHour: 15, name: "Lunch-break lifter", art: "lunch" },
  { untilHour: 21, name: "After-work lifter", art: "evening" },
  { untilHour: 24, name: "Night owl", art: "night" },
];

const PERCENTILE_TEXT: Record<IRecapPercentileMetric, string> = {
  workouts: "workouts",
  streakWeeks: "longest streak",
  tonnageLb: "weight lifted",
  weeks: "weeks trained",
};

const LIFT_ART: Record<IRecapBigLift, string> = {
  squat: "squat",
  benchPress: "bench",
  deadlift: "deadlift",
  overheadPress: "press",
};

const BIG_LIFTS: IRecapBigLift[] = ["squat", "benchPress", "deadlift", "overheadPress"];

function liftArtOf(exerciseId: string): string | undefined {
  const lift = BIG_LIFTS.find((l) => l === exerciseId);
  return lift != null ? LIFT_ART[lift] : undefined;
}

export function RecapCardView_number(n: number): string {
  return Math.round(n).toLocaleString("en-US");
}

const fmt = RecapCardView_number;

function tonnageValue(lb: number, unit: IUnit): number {
  return Math.round(unit === "kg" ? lb / KG_TO_LB : lb);
}

export function RecapCardView_weight(lb: number, unit: IUnit): string {
  const value = unit === "kg" ? lb / KG_TO_LB : lb;
  return `${(Math.round(value * 10) / 10).toLocaleString("en-US")} ${unit}`;
}

function tonnage(lb: number, unit: IUnit): string {
  return `${fmt(tonnageValue(lb, unit))} ${unit}`;
}

function date(ts: number): string {
  const d = new Date(ts);
  return `${MONTHS[d.getMonth()]} ${d.getDate()}`;
}

const SPLIT_GROUP_NAMES: Record<IRecapSplitGroup, string> = {
  legs: "legs",
  push: "chest and shoulders",
  pull: "back",
  arms: "arms",
};
const GROUP_OF_LIFTER_TYPE: Partial<Record<IRecapLifterType, IRecapSplitGroup>> = {
  armDayDino: "arms",
  legDayLegend: "legs",
  pushPro: "push",
  pullMachine: "pull",
};

function lifterTypeWhy(type: IRecapLifterType, shares: Record<IRecapSplitGroup, number>): string {
  const group = GROUP_OF_LIFTER_TYPE[type];
  if (group != null) {
    return `${percent(shares[group])} of your sets were for ${SPLIT_GROUP_NAMES[group]}. More than 4 in 5 lifters.`;
  }
  const groups = (Object.keys(SPLIT_GROUP_NAMES) as IRecapSplitGroup[]).sort((a, b) => shares[b] - shares[a]);
  const list = groups.map((g) => `${SPLIT_GROUP_NAMES[g]} ${percent(shares[g])}`).join(", ");
  return `Your sets: ${list}. No group stood out.`;
}

function lifetimeSub(year: number, milestone: number, total: number, dayOfYear: number | undefined): string {
  const now = `You're at ${fmt(total)} now.`;
  if (dayOfYear == null) {
    return now;
  }
  return `Workout #${fmt(milestone)} was on ${date(Date.UTC(year, 0, 1 + dayOfYear, 12))}. ${now}`;
}

function hourLabel(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  const suffix = h < 12 ? "AM" : "PM";
  return `${h % 12 === 0 ? 12 : h % 12} ${suffix}`;
}

function percent(share: number): string {
  return `${Math.round(share * 100)}%`;
}

function recordText(label: IRecapRecordLabel | undefined, what: string): string | undefined {
  if (label == null) {
    return undefined;
  }
  if (label.kind === "ever") {
    return `Most ${what} in a year. Ever.`;
  }
  return label.kind === "since" ? `Most ${what} since ${label.year}.` : `More ${what} than last year.`;
}

function liftBadgeText(
  label: IRecapRecordLabel | undefined,
  metric: "weight" | "e1rm" | undefined
): string | undefined {
  if (label == null) {
    return undefined;
  }
  const best = metric === "e1rm" ? "Strongest" : "Heaviest";
  if (label.kind === "ever") {
    return `${best} ever.`;
  }
  if (label.kind === "since") {
    return `${best} since ${label.year}.`;
  }
  return metric === "e1rm" ? "Stronger than last year." : "Heavier than last year.";
}

const RARITY_NAMES: Record<IRecapRarity, string> = { standard: "", rare: "Rare", legendary: "Legendary" };

const TIER_LINES: Partial<Record<IRecapRarity, (year: number) => string>> = {
  rare: (year) => `Rare: top 10% of Liftosaur lifters by workouts in ${year}`,
  legendary: (year) => `Legendary: top 1% of Liftosaur lifters by workouts in ${year}`,
};

function compactWeight(lb: number, unit: IUnit): string {
  const value = unit === "kg" ? lb / KG_TO_LB : lb;
  if (value >= 1e6) {
    return `${(value / 1e6).toFixed(2)}M`;
  }
  return value >= 1e3 ? `${Math.round(value / 1e3)}K` : fmt(Math.round(value));
}

function tradingMove(move: IRecapTradingMove, ctx: IRecapViewContext): Omit<IRecapTradingMoveView, "cost"> {
  switch (move.kind) {
    case "club":
      return {
        name: `${fmt(tonnageValue(move.clubLb, ctx.unit))} ${ctx.unit} Club`,
        what: "Squat + bench + deadlift",
        value: fmt(tonnageValue(move.totalLb, ctx.unit)),
      };
    case "plates":
      return {
        name: "Plate Breaker",
        what: `${ctx.nameOf(move.exercise)} with ${move.plates} plates a side`,
        value: `${move.plates}×`,
      };
    case "repPr":
      return {
        name: "Rep Record",
        what: `${ctx.nameOf(move.exercise)} at ${RecapCardView_weight(move.weightLb, ctx.unit)}`,
        value: String(move.reps),
      };
    case "progress":
      return {
        name: "Power Surge",
        what: `${LIFT_NAMES[move.lift]} e1RM this year`,
        value: `+${Math.round(move.growthPercent)}%`,
      };
    case "streak":
      return { name: "Iron Streak", what: "Weeks in a row", value: String(move.weeks) };
  }
}

function hours(value: number): string {
  return value >= 10 ? fmt(value) : (Math.round(value * 10) / 10).toString();
}

const MAX_PROGRAM_CARDS = 3;
const TIME_OF_DAY_WINDOW = 3;

function hourBars(counts: number[], fromHour: number): { heights: number[]; peak: boolean[] } {
  const max = Math.max(1, ...counts);
  return {
    heights: counts.map((c) => c / max),
    peak: counts.map((_, hour) => (hour - fromHour + 24) % 24 < TIME_OF_DAY_WINDOW),
  };
}

const GRID_ROWS = 4;
const GRID_COLUMNS = 13;
const GRID_WEEKS = GRID_ROWS * GRID_COLUMNS;

function weekGrid(card: { weeks: number; startWeek: number; trainedWeeks: number[] }): IRecapCardView["weekGrid"] {
  const trained = new Set(card.trainedWeeks);
  const rows = Array.from({ length: GRID_ROWS }, (_, row) => ({
    label: MONTHS[row * 3],
    cells: Array.from({ length: GRID_COLUMNS }, (__, column): IRecapWeekCell => {
      const week = row * GRID_COLUMNS + column;
      if (week >= card.startWeek && week < card.startWeek + card.weeks) {
        return "streak";
      }
      return trained.has(week) ? "trained" : "off";
    }),
  }));
  return { rows };
}

function shortDate(d: Date): string {
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

function streakText(year: number, card: { weeks: number; startWeek: number; trainedWeeks: number[] }): string {
  const shown = card.trainedWeeks.filter((w) => w >= 0 && w < GRID_WEEKS).length;
  const from = RecapCalendar_weekMonday(year, card.startWeek);
  const to = RecapCalendar_weekMonday(year, card.startWeek + card.weeks);
  to.setUTCDate(to.getUTCDate() - 1);
  return `You showed up ${shown} of ${GRID_WEEKS} weeks. Orange is ${shortDate(from)} to ${shortDate(to)}.`;
}

const BOOK_BOX: [number, number, number, number] = [0.38, 0.54, 0.62, 0.655];
const BOOK_ASPECT = 600 / 900;
const BOOK_LONG_NAME = 22;
const CALENDAR_PAGE_BOX: [number, number, number, number] = [185 / 426, 272 / 561, 300 / 426, 385 / 561];
const CALENDAR_ART_ASPECT = 426 / 561;
const ROSETTE_BOX: [number, number, number, number] = [234 / 600, 445 / 900, 364 / 600, 577 / 900];
const ROSETTE_NEAR_BOX: [number, number, number, number] = [386 / 600, 112 / 900, 518 / 600, 243 / 900];
const ROSETTE_ART_ASPECT = 600 / 900;

function bookLabel(name: string | undefined): IRecapArtLabel | undefined {
  if (name == null) {
    return undefined;
  }
  return { text: name, box: BOOK_BOX, size: name.length > BOOK_LONG_NAME ? 0.032 : 0.04, aspect: BOOK_ASPECT };
}

function busiestMonthText(year: number, dayCounts: number[] | undefined): string | undefined {
  const busiest = dayCounts != null ? RecapCalendarLayout_busiestMonth(year, dayCounts) : undefined;
  return busiest != null
    ? `Busiest month: ${busiest.name}, ${fmt(busiest.count)} ${busiest.count === 1 ? "workout" : "workouts"}`
    : undefined;
}

export function RecapCardView_bars(
  items: Array<{ label: string; value: number; text: string; current: boolean }>,
  fromZero: boolean = false
): IRecapBarView[] {
  const values = items.map((i) => i.value);
  const hi = Math.max(...values);
  const lo = fromZero ? 0 : Math.min(...values) * 0.8;
  return items.map((i) => ({
    label: i.label,
    value: i.text,
    height: hi > lo ? (i.value - lo) / (hi - lo) : 1,
    current: i.current,
  }));
}

function yearBars(
  year: number,
  items: Array<{ year: number; value: number; text: string }>,
  fromZero: boolean
): IRecapBarView[] {
  const bars = RecapCardView_bars(
    items.map((i) => ({
      label: yearLabel(i.year),
      value: i.value,
      text: i.text,
      current: i.year === year,
    })),
    fromZero
  );
  const byYear = new Map(items.map((i, index) => [i.year, bars[index]]));
  const first = Math.min(...items.map((i) => i.year));
  const last = Math.max(...items.map((i) => i.year));
  return Array.from(
    { length: last - first + 1 },
    (_, i) =>
      byYear.get(first + i) ?? {
        label: yearLabel(first + i),
        value: "-",
        height: 0,
        current: false,
        missing: true,
      }
  );
}

function yearLabel(year: number): string {
  return `'${String(year).slice(2)}`;
}

const YEARS_HINT = "Tap to see your years";

function yearFlip(
  title: string,
  year: number,
  items: Array<{ year: number; value: number; text: string }>
): IRecapCardView["flip"] {
  if (items.length < 2) {
    return undefined;
  }
  return {
    title,
    hint: YEARS_HINT,
    bars: yearBars(year, items, true),
  };
}

function hoursFlip(
  title: string,
  year: number,
  byYear?: Array<{ year: number; hours: number; estimated?: boolean }>
): IRecapCardView["flip"] {
  return yearFlip(
    title,
    year,
    (byYear ?? []).map((y) => ({
      year: y.year,
      value: y.hours,
      text: `${y.estimated ? "~" : ""}${fmt(Math.round(y.hours))}`,
    }))
  );
}

function prLine(pr: IRecapPr, ctx: IRecapViewContext): IRecapListCard {
  const { unit } = ctx;
  return {
    name: `${ctx.nameOf(pr.exercise)} · ${date(pr.date)}`,
    weeks: `${RecapCardView_weight(pr.weightLb, unit)} × ${pr.reps}`,
    note:
      pr.kind === "weight"
        ? `Heaviest ever, up from ${RecapCardView_weight(pr.previousLb, unit)}`
        : `Best e1RM: ${tonnage(pr.valueLb, unit)}, up from ${tonnage(pr.previousLb, unit)}`,
  };
}

function hoursCount(value: number): number | undefined {
  return value >= 10 ? Math.round(value) : undefined;
}

export function RecapCardView_of(card: IRecapCard, ctx: IRecapViewContext): IRecapCardView {
  const base = viewOf(card, ctx);
  const view = card.variant != null ? { ...base, key: `${base.key}:${card.variant}` } : base;
  if (card.gate == null && card.variant == null) {
    return view;
  }
  const gateText = card.gate != null ? `${card.gate.rule} · you: ${card.gate.value}` : undefined;
  const variantText = card.variant != null ? `variant: ${card.variant}` : undefined;
  return {
    ...view,
    debug: {
      text: [gateText, variantText].filter((t) => t != null).join(" · "),
      passed: card.gate?.passed ?? true,
    },
  };
}

const BIG_MAX_FONT = 72;
const BIG_LONG_FONT = 44;
const BIG_LONG_CHARS = 9;
const BIG_CHAR_WIDTH_EM = 0.68;

const WEEKDAY_FONT = 48;

export function RecapCardView_bigFont(
  big: string,
  width: number,
  maxFont: number = BIG_MAX_FONT
): { fontSize: number; lineHeight: number; marginBottom: number } {
  const longestWord = Math.max(...big.split(" ").map((w) => w.length), 1);
  const wordFont = Math.floor(width / (longestWord * BIG_CHAR_WIDTH_EM));
  if (big.length > BIG_LONG_CHARS) {
    const longFont = Math.min(BIG_LONG_FONT, wordFont);
    return { fontSize: longFont, lineHeight: Math.round(longFont * 1.18), marginBottom: 2 };
  }
  const fontSize = Math.min(maxFont, wordFont);
  return { fontSize, lineHeight: Math.round(fontSize * 1.14), marginBottom: -Math.round(fontSize / 6) };
}

export function RecapCardView_deck(cards: IRecapCard[], ctx: IRecapViewContext): IRecapCardView[] {
  const views = [RecapCardView_intro(ctx.year), ...cards.map((card) => RecapCardView_of(card, ctx))];
  return views.map((view, i) => (i < views.length - 1 ? { ...view, hint: SWIPE_HINT } : view));
}

const SWIPE_HINT = "Swipe up";

export function RecapCardView_intro(year: number): IRecapCardView {
  return {
    key: "intro",
    theme: "deep",
    title: "Your year in the gym",
    big: "",
    yearDrop: `${year}`,
    sub: "Let's look back.",
    art: "flex",
    noShare: true,
  };
}

function viewOf(card: IRecapCard, ctx: IRecapViewContext): IRecapCardView {
  const { unit, year } = ctx;
  switch (card.id) {
    case "workouts":
      return {
        key: card.id,
        theme: "deep",
        title: `Your ${year} in the gym`,
        big: fmt(card.count),
        count: Math.round(card.count),
        after: "workouts",
        chip: recordText(card.label, "workouts"),
        calendar: card.dayCounts != null ? { year, dayCounts: card.dayCounts } : undefined,
        sub: busiestMonthText(year, card.dayCounts),
        flip: yearFlip(
          "Workouts by year",
          year,
          card.byYear.map((y) => ({ year: y.year, value: y.count, text: fmt(y.count) }))
        ),
        art: "point",
      };
    case "streak":
      return {
        key: card.id,
        theme: "deep",
        title: "Longest streak",
        big: fmt(card.weeks),
        count: Math.round(card.weeks),
        after: "weeks in a row",
        weekGrid: weekGrid(card),
        sub: streakText(year, card),
        art: "walk",
      };
    case "comeback":
      return {
        key: card.id,
        theme: "lilac",
        title: "The comeback",
        big: `${card.breakWeeks} weeks off`,
        sub: `Then you came back and trained ${card.runWeeks} weeks in a row.`,
        art: "door",
        clip: { name: "door-kick-lilac", repeat: false },
      };
    case "gymTime":
      return {
        key: card.id,
        theme: "violet7",
        title: "Time in the gym",
        big: hours(card.hours),
        count: hoursCount(card.hours),
        after: "hours",
        sub: "From your first set to your last, every workout.",
        flip: hoursFlip("Hours in the gym by year", year, card.byYear),
        art: "hourglass",
      };
    case "restTime":
      return {
        key: card.id,
        theme: "gray",
        title: "Between sets you rested",
        big: hours(card.hours),
        count: hoursCount(card.hours),
        after: "hours",
        sub: "We won't ask what you were scrolling.",
        flip: hoursFlip("Hours resting by year", year, card.byYear),
        art: "phone",
      };
    case "timeOfDay": {
      const time = TIMES_OF_DAY.find((t) => card.fromHour + 1 < t.untilHour) ?? TIMES_OF_DAY[3];
      return {
        key: card.id,
        theme: "deep",
        title: time.name,
        big: hourLabel(card.fromHour + 1),
        sub: `${percent(card.share)} of your workouts started between ${hourLabel(card.fromHour)} and ${hourLabel(card.fromHour + 3)}.`,
        hours: card.hourCounts != null ? hourBars(card.hourCounts, card.fromHour) : undefined,
        art: time.art,
      };
    }
    case "weekday":
      return {
        key: card.id,
        theme: "lilac",
        title: "Your day",
        big: WEEKDAYS[card.weekday],
        bigMaxFont: WEEKDAY_FONT,
        sub: `You trained on ${WEEKDAYS[card.weekday]} in ${percent(card.share)} of your weeks.`,
        art: "weekday",
        artLabel: {
          text: WEEKDAYS[card.weekday].slice(0, 3),
          box: CALENDAR_PAGE_BOX,
          size: 0.085,
          aspect: CALENDAR_ART_ASPECT,
        },
      };
    case "tonnage":
      return {
        key: card.id,
        theme: "violet",
        title: "You lifted",
        big: tonnage(card.tonnageLb, unit),
        count: tonnageValue(card.tonnageLb, unit),
        after: `this year`,
        sub:
          card.vsLastYearPercent != null ? `+${Math.round(card.vsLastYearPercent)}% more than last year.` : undefined,
        chip: recordText(card.label, "weight lifted"),
        flip: yearFlip(
          `${unit === "kg" ? "Kilograms" : "Pounds"} lifted by year`,
          year,
          (card.byYear ?? []).map((y) => ({ year: y.year, value: y.tonnageLb, text: compactWeight(y.tonnageLb, unit) }))
        ),
        art: "wheelbarrow",
      };
    case "liftProgress":
      return {
        key: card.id,
        theme: "deep",
        title: `Your ${LIFT_NAMES[card.lift].toLowerCase()} grew`,
        big: `+${Math.round(card.growthPercent)}%`,
        sub: `Estimated 1RM, ${year - 1} vs ${year}. More than ${Math.round(card.betterThanPercent)}% of Liftosaur lifters.`,
        art: "doorframe",
      };
    case "club":
      return card.isClose
        ? {
            key: card.id,
            theme: "paper",
            title: "Almost in the club",
            big: `${tonnage(card.clubLb - card.totalLb, unit)} to go`,
            sub: `Your squat, bench and deadlift add up to ${tonnage(card.totalLb, unit)}.`,
            art: "club-near",
            artLabel: {
              text: `${fmt(tonnageValue(card.clubLb, unit))}\n${unit}`,
              box: ROSETTE_NEAR_BOX,
              size: 0.065,
              aspect: ROSETTE_ART_ASPECT,
            },
          }
        : {
            key: card.id,
            theme: "paper",
            title: "Welcome to the club",
            big: tonnage(card.clubLb, unit),
            sub: `Your squat, bench and deadlift add up to ${tonnage(card.totalLb, unit)}.`,
            art: "club",
            artLabel: {
              text: `${fmt(tonnageValue(card.clubLb, unit))}\n${unit}`,
              box: ROSETTE_BOX,
              size: 0.065,
              aspect: ROSETTE_ART_ASPECT,
            },
          };
    case "lifterType": {
      const type = LIFTER_TYPES[card.type];
      return {
        key: card.id,
        theme: "dark",
        title: "You are",
        big: type.name,
        chip: type.line,
        sub: lifterTypeWhy(card.type, card.shares),
        art: type.art,
        egg: { title: "One more thing.", prompt: "What kind of lifter are you? Tap the egg." },
      };
    }
    case "programs":
      return {
        key: card.id,
        theme: "deep",
        title: "You ran",
        big: "",
        programs: {
          cards: card.programs
            .slice(0, MAX_PROGRAM_CARDS)
            .map((p) => ({ name: p.name, weeks: `${p.weeks} ${p.weeks === 1 ? "week" : "weeks"}` })),
          more:
            card.programs.length > MAX_PROGRAM_CARDS ? `+ ${card.programs.length - MAX_PROGRAM_CARDS} more` : undefined,
        },
        art: "book",
        artLabel: bookLabel(card.programs[0]?.name),
      };
    case "standout":
      return {
        key: card.id,
        theme: "orange",
        title: "Your favorite exercise",
        big: ctx.nameOf(card.exercise),
        after: `${fmt(card.sets)} sets`,
        sub: `${percent(card.share)} of all your sets this year.`,
        art: "hug",
      };
    case "percentile":
      return {
        key: card.id,
        theme: "violet7",
        title: "Top 10%",
        big: card.metric === "tonnageLb" ? tonnage(card.value, unit) : fmt(card.value),
        after: PERCENTILE_TEXT[card.metric],
        sub: `You are in the top 10% of Liftosaur lifters by ${PERCENTILE_TEXT[card.metric]} in ${year}.`,
        art: "podium",
      };
    case "plateMilestone":
      return {
        key: card.id,
        theme: "violet",
        title: "First time on the bar",
        big: `${card.unit === "kg" ? PLATE_KG[card.plates] : PLATE_LB[card.plates]} ${card.unit}`,
        sub: `${PLATE_WORDS[card.plates]}. ${ctx.nameOf(card.exercise)}, ${date(card.evidence.date)}.`,
        plates: card.plates,
      };
    case "repPr": {
      const liftArt = liftArtOf(card.exercise.id);
      return {
        key: card.id,
        theme: "pale",
        title: "Rep PR",
        big: `${card.evidence.reps} reps`,
        after: `${ctx.nameOf(card.exercise)} at ${RecapCardView_weight(card.evidence.weightLb, unit)}`,
        sub: `Your best before: ${card.previousBestReps}.`,
        art: liftArt != null ? `${liftArt}-top` : "flex",
        clip: liftArt != null ? { name: `${liftArt}-pale`, repeat: true } : undefined,
      };
    }
    case "prs": {
      const peak = Math.max(...card.byMonth);
      return {
        key: card.id,
        theme: "lilac",
        title: "Your PRs",
        big: fmt(card.count),
        count: card.count,
        after: `PRs in ${card.exercises} ${card.exercises === 1 ? "exercise" : "exercises"}`,
        chip: recordText(card.label, "PRs"),
        programs: { cards: card.best.map((pr) => prLine(pr, ctx)) },
        flip: {
          title: `PRs by month, ${year}`,
          hint: "Tap to see them by month",
          bars: RecapCardView_bars(
            card.byMonth.map((n, i) => ({
              label: MONTHS[i].slice(0, 1),
              value: n,
              text: n > 0 ? fmt(n) : "",
              current: n === peak,
            })),
            true
          ),
        },
      };
    }
    case "lifetimeWorkouts":
      return {
        key: card.id,
        theme: "paper",
        title: "You crossed",
        big: fmt(card.milestone),
        after: "workouts with Liftosaur",
        sub: lifetimeSub(year, card.milestone, card.total, card.crossedDayOfYear),
        art: "cake",
      };
    case "marathon":
      return {
        key: card.id,
        theme: "paper",
        title: "Your longest workout",
        big: `${Math.floor(card.minutes / 60)} h ${Math.round(card.minutes % 60)} min`,
        sub: `${date(card.date)}. Longer than ${Math.round(card.longerThanPercent)}% of Liftosaur workouts.`,
        art: "tent",
      };
    case "summary":
      return {
        key: card.id,
        theme: "pale",
        title: `Your ${year}`,
        big: `${fmt(card.workouts)} workouts`,
        chip: LIFTER_TYPES[card.lifterType].name,
        stats: [
          card.prs > 0 ? { value: fmt(card.prs), label: "PRs" } : { value: hours(card.hours), label: "hours" },
          { value: fmt(card.sets), label: "sets" },
          { value: fmt(card.streakWeeks), label: "week streak" },
        ],
        art: "selfie",
      };
    case "tradingCard": {
      const type = LIFTER_TYPES[card.lifterType];
      return {
        key: card.id,
        theme: "deep",
        title: `Your ${year}, on one card`,
        big: "",
        trading: {
          rarity: card.rarity,
          name: type.name,
          level: card.level,
          art: type.art,
          line: `"${type.line}"`,
          workouts: `Lifter · ${fmt(card.workouts)} workouts`,
          set: `LFT${String(year).slice(-2)}`,
          series: `${year} SERIES`,
          moves: [
            ...(card.top != null
              ? [
                  {
                    cost: 2,
                    name: `${ctx.nameOf(card.top.exercise)} Mastery`,
                    what: "Sets this year",
                    value: fmt(card.top.sets),
                  },
                ]
              : []),
            { cost: 3, ...tradingMove(card.move, ctx) },
          ],
          stats: [
            { value: fmt(Math.round(card.hours)), label: "Hours" },
            { value: fmt(card.sets), label: "Sets" },
            ...(card.prs > 0 ? [{ value: fmt(card.prs), label: "PRs" }] : []),
          ],
          footer: [
            "Illus. Liftosaur",
            `${fmt(card.workouts)}/365${RARITY_NAMES[card.rarity] ? ` · ${RARITY_NAMES[card.rarity]}` : ""}`,
            `© ${year}`,
          ],
          tierLine: TIER_LINES[card.rarity]?.(year),
        },
      };
    }
    default: {
      const lift = card.lift;
      return {
        key: card.id,
        theme: "gray",
        title: LIFT_NAMES[lift],
        big: RecapCardView_weight(card.heaviest.weightLb, unit),
        after: `${card.heaviest.reps} ${card.heaviest.reps === 1 ? "rep" : "reps"}, ${date(card.heaviest.date)}`,
        chip: liftBadgeText(card.badge, card.badgeMetric),
        flip:
          card.e1rmByYear.length > 1
            ? {
                title: LIFT_NAMES[lift],
                subtitle: `Estimated 1RM by year, ${unit}`,
                hint: YEARS_HINT,
                bars: yearBars(
                  year,
                  card.e1rmByYear.map((e) => ({
                    year: e.year,
                    value: e.e1rmLb,
                    text: String(Math.round(unit === "kg" ? e.e1rmLb / KG_TO_LB : e.e1rmLb)),
                  })),
                  false
                ),
              }
            : undefined,
        art: `${LIFT_ART[lift]}-top`,
        clip: { name: `${LIFT_ART[lift]}-gray`, repeat: true },
      };
    }
  }
}
