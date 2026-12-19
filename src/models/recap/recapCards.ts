import { RecapVariants_expand } from "./recapVariants";
import { IUnit } from "../../types";
import {
  IRecapBigLift,
  IRecapCard,
  IRecapDefinition,
  IRecapFacts,
  IRecapLifterType,
  IRecapPercentileMetric,
  IRecapRank,
  IRecapRarity,
  IRecapRecordLabel,
  IRecapSplitGroup,
  IRecapTradingMove,
  IRecapYearTime,
} from "./recapTypes";
import { RecapCalendar_firstWeekOrdinal } from "./recapCalendar";

const FULL_DECK_WORKOUTS = 10;
const MIN_STREAK_WEEKS = 4;
const COMEBACK_BREAK_WEEKS = 4;
const COMEBACK_RUN_WEEKS = 4;
const TIME_OF_DAY_WINDOW_HOURS = 3;
const TIME_OF_DAY_MIN_SHARE = 0.5;
const REST_MIN_TIMESTAMP_SHARE = 0.8;
const WEEKDAY_LOYAL_SHARE = 0.8;
const TONNAGE_VS_LAST_YEAR_MIN = 1.1;
const MIN_SINCE_GAP_YEARS = 3;
const MIN_LIFT_SESSIONS = 5;
const MIN_PROGRAM_WEEKS = 4;
const STANDOUT_MIN_SHARE = 0.1;
const MIN_PRS = 3;
const TOP_PRS = 3;
const LIFT_PROGRESS_MIN_PERCENT = 90;
const MARATHON_MIN_MINUTES = 120;
const CLUBS_LB = [500, 750, 1000, 1200, 1500];
const CLUBS_KG = [200, 300, 400, 500, 600];
const KG_TO_LB = 2.20462;
const CLUB_CLOSE_RATIO = 0.95;
const LIFETIME_MILESTONES = [100, 250, 500, 1000];
const BIG_LIFTS: IRecapBigLift[] = ["squat", "benchPress", "deadlift", "overheadPress"];
const CLUB_LIFTS: IRecapBigLift[] = ["squat", "benchPress", "deadlift"];
const SPLIT_GROUPS: IRecapSplitGroup[] = ["arms", "legs", "push", "pull"];
const LIFTER_TYPE_OF_GROUP: Record<IRecapSplitGroup, IRecapLifterType> = {
  arms: "armDayDino",
  legs: "legDayLegend",
  push: "pushPro",
  pull: "pullMachine",
};
const PERCENTILE_METRICS: IRecapPercentileMetric[] = ["workouts", "streakWeeks", "tonnageLb", "weeks"];

export function RecapCards_recordLabel(byYear: Record<number, number>, year: number): IRecapRecordLabel | undefined {
  const current = byYear[year] ?? 0;
  const prior = Object.keys(byYear)
    .map(Number)
    .filter((y) => y < year && (byYear[y] ?? 0) > 0);
  if (current <= 0 || prior.length === 0) {
    return undefined;
  }
  if (prior.every((y) => byYear[y] < current)) {
    return { kind: "ever" };
  }
  const lastAtLeast = Math.max(...prior.filter((y) => byYear[y] >= current));
  if (year - lastAtLeast >= MIN_SINCE_GAP_YEARS) {
    return { kind: "since", year: lastAtLeast };
  }
  const previous = byYear[year - 1];
  return previous != null && current > previous ? { kind: "vsLastYear" } : undefined;
}

export function RecapCards_longestRun(weeks: number[]): number {
  return RecapCards_longestRunAt(weeks).length;
}

export function RecapCards_longestRunAt(weeks: number[]): { start: number; length: number } {
  let best = { start: weeks[0] ?? 0, length: 0 };
  let run = 0;
  for (let i = 0; i < weeks.length; i++) {
    run = i > 0 && weeks[i] === weeks[i - 1] + 1 ? run + 1 : 1;
    if (run > best.length) {
      best = { start: weeks[i] - run + 1, length: run };
    }
  }
  return best;
}

interface ICandidate {
  card: IRecapCard;
  passed: boolean;
  value: string;
}

function percentText(share: number): string {
  return `${Math.round(share * 100)}%`;
}

function comebackOf(weeks: number[]): ICandidate | undefined {
  let best: { breakWeeks: number; runWeeks: number } | undefined;
  let longest: { breakWeeks: number; runWeeks: number } | undefined;
  for (let i = 1; i < weeks.length; i++) {
    const breakWeeks = weeks[i] - weeks[i - 1] - 1;
    if (breakWeeks < 1) {
      continue;
    }
    const runWeeks = RecapCards_longestRun(weeks.slice(i));
    if (longest == null || breakWeeks > longest.breakWeeks) {
      longest = { breakWeeks, runWeeks };
    }
    const passes = breakWeeks >= COMEBACK_BREAK_WEEKS && runWeeks >= COMEBACK_RUN_WEEKS;
    if (passes && (best == null || breakWeeks > best.breakWeeks)) {
      best = { breakWeeks, runWeeks };
    }
  }
  const pick = best ?? longest;
  return pick != null
    ? {
        card: { id: "comeback", ...pick },
        passed: best != null,
        value: `${pick.breakWeeks} wk off, then ${pick.runWeeks} wk run`,
      }
    : undefined;
}

function rankOf(ranks: IRecapRank[], value: number): number {
  let below = 0;
  for (const rank of ranks) {
    if (value >= rank.value) {
      below = Math.max(below, rank.belowPercent);
    }
  }
  return below;
}

function shareOf(facts: IRecapFacts): Record<IRecapSplitGroup, number> {
  const g = facts.groupSets;
  const counted = g.arms + g.legs + g.push + g.pull;
  const share = (n: number): number => (counted > 0 ? n / counted : 0);
  return { arms: share(g.arms), legs: share(g.legs), push: share(g.push), pull: share(g.pull) };
}

export function RecapCards_lifterType(facts: IRecapFacts, definition: IRecapDefinition): IRecapLifterType {
  const shares = shareOf(facts);
  let best: IRecapLifterType = "balancedBeast";
  let bestRatio = 1;
  for (const group of SPLIT_GROUPS) {
    const ratio = shares[group] / definition.lifterTypeCutoffs[group];
    if (ratio >= bestRatio) {
      bestRatio = ratio;
      best = LIFTER_TYPE_OF_GROUP[group];
    }
  }
  return best;
}

function workoutsOf(facts: IRecapFacts, year: number): number {
  return facts.byYear[year]?.workouts ?? 0;
}

export function RecapCards_rarity(facts: IRecapFacts, definition: IRecapDefinition): IRecapRarity {
  const workouts = workoutsOf(facts, definition.year);
  if (workouts >= definition.cutoffs.rarity.legendaryWorkouts) {
    return "legendary";
  }
  return workouts >= definition.cutoffs.rarity.rareWorkouts ? "rare" : "standard";
}

function byYearOf(
  facts: IRecapFacts,
  pick: (v: { workouts: number; tonnageLb: number }) => number
): Record<number, number> {
  const result: Record<number, number> = {};
  for (const year of Object.keys(facts.byYear).map(Number)) {
    result[year] = pick(facts.byYear[year]);
  }
  return result;
}

function yearsUpTo(byYear: Record<number, unknown>, year: number): number[] {
  return Object.keys(byYear)
    .map(Number)
    .filter((y) => y <= year)
    .sort((a, b) => a - b);
}

function hoursByYear(
  facts: IRecapFacts,
  year: number,
  minutesOf: (t: IRecapYearTime) => number
): Array<{ year: number; hours: number }> {
  return yearsUpTo(facts.timeByYear, year)
    .map((y) => ({ year: y, hours: minutesOf(facts.timeByYear[y]) / 60 }))
    .filter((y) => y.hours > 0);
}

function isWellTimed(time: IRecapYearTime): boolean {
  return time.sets > 0 && time.timedSets / time.sets >= REST_MIN_TIMESTAMP_SHARE;
}

function restHoursByYear(
  facts: IRecapFacts,
  year: number
): Array<{ year: number; hours: number; estimated?: boolean }> {
  const wellTimed = yearsUpTo(facts.timeByYear, year)
    .map((y) => facts.timeByYear[y])
    .filter(isWellTimed);
  const activeMinutes = wellTimed.reduce((sum, t) => sum + t.activeMinutes, 0);
  const restMinutes = wellTimed.reduce((sum, t) => sum + t.restMinutes, 0);
  const restShare = activeMinutes > 0 ? restMinutes / activeMinutes : 0;
  return hoursByYear(facts, year, (t) =>
    isWellTimed(t) ? t.restMinutes : Math.max(t.restMinutes, t.activeMinutes * restShare)
  ).map((y) => (isWellTimed(facts.timeByYear[y.year]) ? y : { ...y, estimated: true }));
}

function prsByMonth(days: number[], year: number): number[] {
  const months = Array(12).fill(0);
  for (const day of days) {
    months[new Date(Date.UTC(year, 0, 1 + day, 12)).getUTCMonth()] += 1;
  }
  return months;
}

function hasFullPriorYear(facts: IRecapFacts, year: number): boolean {
  return Object.keys(facts.byYear)
    .map(Number)
    .some((y) => y < year && facts.byYear[y].workouts >= FULL_DECK_WORKOUTS);
}

function timeOfDayOf(facts: IRecapFacts, workouts: number): ICandidate {
  let bestHour = 0;
  let bestCount = 0;
  for (let hour = 0; hour < 24; hour++) {
    let count = 0;
    for (let i = 0; i < TIME_OF_DAY_WINDOW_HOURS; i++) {
      count += facts.hourCounts[(hour + i) % 24];
    }
    if (count > bestCount) {
      bestCount = count;
      bestHour = hour;
    }
  }
  const share = workouts > 0 ? bestCount / workouts : 0;
  return {
    card: { id: "timeOfDay", fromHour: bestHour, share, hourCounts: facts.hourCounts },
    passed: share >= TIME_OF_DAY_MIN_SHARE,
    value: percentText(share),
  };
}

function weekdayOf(facts: IRecapFacts): ICandidate | undefined {
  const trained = facts.weekOrdinals.length;
  if (trained === 0) {
    return undefined;
  }
  let weekday = 0;
  for (let d = 1; d < 7; d++) {
    if (facts.weekdayWeeks[d] > facts.weekdayWeeks[weekday]) {
      weekday = d;
    }
  }
  const share = facts.weekdayWeeks[weekday] / trained;
  return {
    card: { id: "weekday", weekday, share },
    passed: trained >= FULL_DECK_WORKOUTS && share >= WEEKDAY_LOYAL_SHARE,
    value: `${trained} wk, ${percentText(share)}`,
  };
}

function liftCards(facts: IRecapFacts, year: number): ICandidate[] {
  const cards: ICandidate[] = [];
  for (const lift of BIG_LIFTS) {
    const f = facts.lifts[lift];
    if (f == null || f.heaviest == null) {
      continue;
    }
    const sessions = f.sessionsByYear[year] ?? 0;
    const e1rmByYear = Object.keys(f.e1rmByYear)
      .map(Number)
      .filter((y) => y <= year)
      .sort((a, b) => a - b)
      .map((y) => ({ year: y, e1rmLb: f.e1rmByYear[y] }));
    const weightBadge = RecapCards_recordLabel(f.heaviestByYear, year);
    const e1rmBadge = weightBadge == null ? RecapCards_recordLabel(f.e1rmByYear, year) : undefined;
    const badge = weightBadge ?? e1rmBadge;
    const badgeMetric = weightBadge != null ? "weight" : e1rmBadge != null ? "e1rm" : undefined;
    cards.push({
      card: { id: `lift:${lift}`, lift, heaviest: f.heaviest, e1rmByYear, badge, badgeMetric },
      passed: sessions >= MIN_LIFT_SESSIONS,
      value: `${sessions} sessions`,
    });
  }
  return cards;
}

function liftProgressOf(facts: IRecapFacts, definition: IRecapDefinition): ICandidate | undefined {
  const year = definition.year;
  let best: ICandidate | undefined;
  let bestGrowth = -Infinity;
  for (const lift of BIG_LIFTS) {
    const f = facts.lifts[lift];
    const current = f?.e1rmByYear[year] ?? 0;
    const previous = f?.e1rmByYear[year - 1] ?? 0;
    if (current <= 0 || previous <= 0) {
      continue;
    }
    const sessions = f?.sessionsByYear[year] ?? 0;
    const sessionsBefore = f?.sessionsByYear[year - 1] ?? 0;
    const growth = current / previous - 1;
    const betterThanPercent = rankOf(definition.cutoffs.liftGrowth[lift], growth);
    const passed =
      sessions >= MIN_LIFT_SESSIONS &&
      sessionsBefore >= MIN_LIFT_SESSIONS &&
      betterThanPercent >= LIFT_PROGRESS_MIN_PERCENT;
    const better = best == null || (passed && !best.passed) || (passed === best.passed && growth > bestGrowth);
    if (better) {
      bestGrowth = growth;
      best = {
        card: { id: "liftProgress", lift, growthPercent: growth * 100, betterThanPercent },
        passed,
        value: `${lift} +${Math.round(growth * 100)}%, top ${100 - betterThanPercent}%, ${sessionsBefore}/${sessions} sessions`,
      };
    }
  }
  return best;
}

function clubOf(facts: IRecapFacts, year: number, unit: IUnit): ICandidate | undefined {
  const clubs = unit === "kg" ? CLUBS_KG.map((kg) => kg * KG_TO_LB) : CLUBS_LB;
  let total = 0;
  let totalBefore = 0;
  for (const lift of CLUB_LIFTS) {
    const byYear = facts.lifts[lift]?.e1rm5ByYear ?? {};
    const current = byYear[year] ?? 0;
    if (current <= 0) {
      return undefined;
    }
    total += current;
    totalBefore += Math.max(
      0,
      ...Object.keys(byYear)
        .map(Number)
        .filter((y) => y < year)
        .map((y) => byYear[y])
    );
  }
  const value = `${Math.round(total)} lb, before ${Math.round(totalBefore)} lb`;
  const crossed = clubs.filter((c) => total >= c && totalBefore < c);
  if (crossed.length > 0) {
    const clubLb = crossed[crossed.length - 1];
    return { card: { id: "club", totalLb: total, clubLb, isClose: false }, passed: true, value };
  }
  const close = clubs.find((c) => total < c && total >= c * CLUB_CLOSE_RATIO && totalBefore < c);
  const next = close ?? clubs.find((c) => total < c);
  return next != null
    ? { card: { id: "club", totalLb: total, clubLb: next, isClose: true }, passed: close != null, value }
    : undefined;
}

function percentileOf(values: Record<IRecapPercentileMetric, number>, definition: IRecapDefinition): ICandidate {
  let best: { metric: IRecapPercentileMetric; ratio: number } = { metric: PERCENTILE_METRICS[0], ratio: -1 };
  for (const metric of PERCENTILE_METRICS) {
    const cutoff = definition.cutoffs.top10[metric];
    const ratio = cutoff > 0 ? values[metric] / cutoff : 0;
    if (ratio > best.ratio) {
      best = { metric, ratio };
    }
  }
  return {
    card: { id: "percentile", metric: best.metric, value: values[best.metric] },
    passed: best.ratio >= 1,
    value: `${best.metric} ${Math.round(values[best.metric])} of ${definition.cutoffs.top10[best.metric]}`,
  };
}

function nthWorkoutDay(dayCounts: number[], n: number): number | undefined {
  let seen = 0;
  for (let day = 0; day < dayCounts.length; day++) {
    seen += dayCounts[day];
    if (seen >= n) {
      return day;
    }
  }
  return undefined;
}

function lifetimeOf(facts: IRecapFacts, year: number): ICandidate | undefined {
  let before = 0;
  for (const y of Object.keys(facts.byYear).map(Number)) {
    if (y < year) {
      before += facts.byYear[y].workouts;
    }
  }
  const through = before + workoutsOf(facts, year);
  const crossed = LIFETIME_MILESTONES.filter((m) => before < m && through >= m);
  const milestone = crossed.length > 0 ? crossed[crossed.length - 1] : LIFETIME_MILESTONES.find((m) => through < m);
  return milestone != null
    ? {
        card: {
          id: "lifetimeWorkouts",
          milestone,
          total: through,
          crossedDayOfYear: crossed.length > 0 ? nthWorkoutDay(facts.dayCounts, milestone - before) : undefined,
        },
        passed: crossed.length > 0,
        value: `${before} before, ${through} now`,
      }
    : undefined;
}

function programsOf(facts: IRecapFacts): ICandidate | undefined {
  if (facts.programs.length === 0) {
    return undefined;
  }
  const long = facts.programs.filter((p) => p.weeks >= MIN_PROGRAM_WEEKS);
  const longest = Math.max(...facts.programs.map((p) => p.weeks));
  return {
    card: { id: "programs", programs: long.length > 0 ? long : facts.programs },
    passed: long.length > 0,
    value: `longest ${longest} wk`,
  };
}

function gate(debug: boolean, rule: string): (candidate: ICandidate | undefined) => IRecapCard | undefined {
  return (candidate: ICandidate | undefined): IRecapCard | undefined => {
    if (candidate == null) {
      return undefined;
    }
    if (!debug) {
      return candidate.passed ? candidate.card : undefined;
    }
    return { ...candidate.card, gate: { rule, value: candidate.value, passed: candidate.passed } };
  };
}

function compact(cards: Array<IRecapCard | undefined | false>): IRecapCard[] {
  return cards.filter((c): c is IRecapCard => c != null && c !== false);
}

export function RecapCards_build(
  facts: IRecapFacts,
  definition: IRecapDefinition,
  unit: IUnit,
  debug: boolean = false
): IRecapCard[] | undefined {
  if (facts.definitionId !== definition.id || facts.rulesVersion !== definition.rulesVersion) {
    throw new Error(`Recap facts ${facts.definitionId}/${facts.rulesVersion} do not match ${definition.id}`);
  }
  const year = definition.year;
  const workouts = workoutsOf(facts, year);
  if (workouts < FULL_DECK_WORKOUTS && !(debug && workouts > 0)) {
    return undefined;
  }
  const current = facts.byYear[year];
  const previous = facts.byYear[year - 1];
  const hasPrior = hasFullPriorYear(facts, year);
  const streak = RecapCards_longestRunAt(facts.weekOrdinals);
  const streakWeeks = streak.length;
  const firstWeek = RecapCalendar_firstWeekOrdinal(year);
  const comeback = comebackOf(facts.weekOrdinals);
  const prCount = facts.prs.countByYear[year] ?? 0;
  const workoutsLabel = hasPrior
    ? RecapCards_recordLabel(
        byYearOf(facts, (v) => v.workouts),
        year
      )
    : undefined;
  const tonnageLabel = hasPrior
    ? RecapCards_recordLabel(
        byYearOf(facts, (v) => v.tonnageLb),
        year
      )
    : undefined;
  const vsLastYear =
    previous != null &&
    previous.workouts >= FULL_DECK_WORKOUTS &&
    previous.tonnageLb > 0 &&
    current.tonnageLb >= previous.tonnageLb * TONNAGE_VS_LAST_YEAR_MIN
      ? (current.tonnageLb / previous.tonnageLb - 1) * 100
      : undefined;
  const lifterType = RecapCards_lifterType(facts, definition);
  const plate = facts.plateMilestones[unit];
  const longest = facts.longestWorkout;
  const hours = facts.activeMinutes / 60;
  const cards = compact([
    {
      id: "workouts",
      count: workouts,
      byYear: Object.keys(facts.byYear)
        .map(Number)
        .filter((y) => y <= year)
        .sort((a, b) => a - b)
        .map((y) => ({ year: y, count: facts.byYear[y].workouts })),
      label: workoutsLabel?.kind === "vsLastYear" ? undefined : workoutsLabel,
      dayCounts: facts.dayCounts,
    },
    gate(
      debug,
      `streak >= ${MIN_STREAK_WEEKS} wk`
    )({
      card: {
        id: "streak",
        weeks: streakWeeks,
        startWeek: streak.start - firstWeek,
        trainedWeeks: facts.weekOrdinals.map((w) => w - firstWeek),
      },
      passed: streakWeeks >= MIN_STREAK_WEEKS,
      value: `${streakWeeks} wk`,
    }),
    gate(debug, `break >= ${COMEBACK_BREAK_WEEKS} wk, then run >= ${COMEBACK_RUN_WEEKS} wk`)(comeback),
    gate(
      debug,
      "hours > 0"
    )({
      card: { id: "gymTime", hours, byYear: hoursByYear(facts, year, (t) => t.activeMinutes) },
      passed: hours > 0,
      value: `${hours.toFixed(1)} h`,
    }),
    gate(
      debug,
      `sets with timestamps >= ${percentText(REST_MIN_TIMESTAMP_SHARE)}`
    )({
      card: {
        id: "restTime",
        hours: facts.restMinutes / 60,
        byYear: restHoursByYear(facts, year),
      },
      passed: facts.timestampShare >= REST_MIN_TIMESTAMP_SHARE,
      value: percentText(facts.timestampShare),
    }),
    gate(
      debug,
      `${TIME_OF_DAY_WINDOW_HOURS}-hour window >= ${percentText(TIME_OF_DAY_MIN_SHARE)}`
    )(timeOfDayOf(facts, workouts)),
    gate(debug, `>= ${FULL_DECK_WORKOUTS} wk, one weekday >= ${percentText(WEEKDAY_LOYAL_SHARE)}`)(weekdayOf(facts)),
    gate(
      debug,
      "tonnage > 0"
    )({
      card: {
        id: "tonnage",
        tonnageLb: current.tonnageLb,
        vsLastYearPercent: vsLastYear,
        label: tonnageLabel?.kind === "vsLastYear" ? undefined : tonnageLabel,
        byYear: yearsUpTo(facts.byYear, year)
          .map((y) => ({ year: y, tonnageLb: facts.byYear[y].tonnageLb }))
          .filter((y) => y.tonnageLb > 0),
      },
      passed: current.tonnageLb > 0,
      value: `${Math.round(current.tonnageLb)} lb`,
    }),
    ...liftCards(facts, year).map(gate(debug, `>= ${MIN_LIFT_SESSIONS} sessions`)),
    gate(
      debug,
      `PRs >= ${MIN_PRS}`
    )({
      card: {
        id: "prs",
        count: prCount,
        exercises: facts.prs.best.length,
        byMonth: prsByMonth(facts.prs.days, year),
        best: facts.prs.best.slice(0, TOP_PRS),
        label: hasPrior ? RecapCards_recordLabel(facts.prs.countByYear, year) : undefined,
      },
      passed: prCount >= MIN_PRS,
      value: `${prCount}`,
    }),
    gate(
      debug,
      `>= ${MIN_LIFT_SESSIONS} sessions both years, top ${100 - LIFT_PROGRESS_MIN_PERCENT}%`
    )(liftProgressOf(facts, definition)),
    gate(debug, `crossed a club, or >= ${percentText(CLUB_CLOSE_RATIO)} of one`)(clubOf(facts, year, unit)),
    plate != null && {
      id: "plateMilestone",
      exercise: plate.exercise,
      plates: plate.plates,
      unit,
      evidence: plate.evidence,
    },
    gate(
      debug,
      `top exercise >= ${percentText(STANDOUT_MIN_SHARE)} of sets`
    )(
      facts.topExercise != null
        ? {
            card: {
              id: "standout",
              exercise: facts.topExercise.exercise,
              sets: facts.topExercise.sets,
              share: facts.topExercise.share,
            },
            passed: facts.topExercise.share >= STANDOUT_MIN_SHARE,
            value: percentText(facts.topExercise.share),
          }
        : undefined
    ),
    gate(debug, `a program >= ${MIN_PROGRAM_WEEKS} wk`)(programsOf(facts)),
    gate(debug, `cross ${LIFETIME_MILESTONES.join("/")} workouts this year`)(lifetimeOf(facts, year)),
    gate(
      debug,
      `longest workout >= ${MARATHON_MIN_MINUTES} min`
    )(
      longest != null
        ? {
            card: {
              id: "marathon",
              minutes: longest.minutes,
              date: longest.date,
              longerThanPercent: rankOf(definition.cutoffs.workoutMinutes, longest.minutes),
            },
            passed: longest.minutes >= MARATHON_MIN_MINUTES,
            value: `${Math.round(longest.minutes)} min`,
          }
        : undefined
    ),
    gate(
      debug,
      "a top-10% cutoff"
    )(
      percentileOf(
        { workouts, streakWeeks, tonnageLb: current.tonnageLb, weeks: facts.weekOrdinals.length },
        definition
      )
    ),
    { id: "lifterType", type: lifterType, shares: shareOf(facts) },
    { id: "summary", workouts, hours, prs: prCount, sets: facts.timeByYear[year]?.sets ?? 0, streakWeeks, lifterType },
  ]);
  const shown = cards.filter((c) => c.gate == null || c.gate.passed);
  const deck: IRecapCard[] = [
    ...cards,
    {
      id: "tradingCard",
      rarity: RecapCards_rarity(facts, definition),
      lifterType,
      workouts,
      level: Object.keys(facts.byYear).filter((y) => Number(y) <= year && facts.byYear[Number(y)].workouts > 0).length,
      hours,
      sets: facts.timeByYear[year]?.sets ?? 0,
      prs: prCount,
      top:
        facts.topExercise != null ? { exercise: facts.topExercise.exercise, sets: facts.topExercise.sets } : undefined,
      move: RecapCards_tradingMove(shown, streakWeeks),
    },
  ];
  return debug ? RecapVariants_expand(deck) : deck;
}

export function RecapCards_tradingMove(cards: IRecapCard[], streakWeeks: number): IRecapTradingMove {
  for (const card of cards) {
    if (card.id === "club" && !card.isClose) {
      return { kind: "club", clubLb: card.clubLb, totalLb: card.totalLb };
    }
  }
  for (const card of cards) {
    if (card.id === "plateMilestone") {
      return { kind: "plates", exercise: card.exercise, plates: card.plates };
    }
  }
  for (const card of cards) {
    if (card.id === "repPr") {
      return { kind: "repPr", exercise: card.exercise, weightLb: card.evidence.weightLb, reps: card.evidence.reps };
    }
  }
  for (const card of cards) {
    if (card.id === "liftProgress") {
      return { kind: "progress", lift: card.lift, growthPercent: card.growthPercent };
    }
  }
  return { kind: "streak", weeks: streakWeeks };
}
