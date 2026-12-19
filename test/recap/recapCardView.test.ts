import "mocha";
import { expect } from "chai";
import {
  RecapCardView_bigFont,
  RecapCardView_deck,
  RecapCardView_isLight,
  RecapCardView_of,
  RecapCardView_weight,
  IRecapTheme,
  IRecapViewContext,
} from "../../src/models/recap/recapCardView";

const lb: IRecapViewContext = { year: 2026, unit: "lb", nameOf: (e) => e.id };
const kg: IRecapViewContext = { ...lb, unit: "kg" };
const evidence = { recordId: 1, date: new Date(2026, 2, 14).getTime(), weightLb: 220.462, reps: 3 };

describe("RecapCardView", () => {
  it("shows weights in the lifter's unit", () => {
    expect(RecapCardView_weight(220.462, "kg")).to.equal("100 kg");
    expect(RecapCardView_weight(225, "lb")).to.equal("225 lb");
    expect(RecapCardView_weight(56.25, "kg")).to.equal("25.5 kg");
  });

  it("explains the lifter type with the share of sets", () => {
    const shares = { arms: 0.31, legs: 0.3, push: 0.24, pull: 0.15 };
    expect(RecapCardView_of({ id: "lifterType", type: "armDayDino", shares }, lb).sub).to.equal(
      "31% of your sets were for arms. More than 4 in 5 lifters."
    );
    expect(RecapCardView_of({ id: "lifterType", type: "balancedBeast", shares }, lb).sub).to.equal(
      "Your sets: arms 31%, legs 30%, chest and shoulders 24%, back 15%. No group stood out."
    );
  });

  it("says when the lifter crossed the workout milestone, and where they are now", () => {
    const crossed = RecapCardView_of({ id: "lifetimeWorkouts", milestone: 500, total: 532, crossedDayOfYear: 162 }, lb);
    expect(crossed.sub).to.equal("Workout #500 was on Jun 12. You're at 532 now.");
    const notYet = RecapCardView_of({ id: "lifetimeWorkouts", milestone: 500, total: 480 }, lb);
    expect(notYet.sub).to.equal("You're at 480 now.");
  });

  it("shows tonnage with thousands separators", () => {
    expect(RecapCardView_of({ id: "tonnage", tonnageLb: 1234567 }, lb).big).to.equal("1,234,567 lb");
    expect(RecapCardView_of({ id: "tonnage", tonnageLb: 220462 }, kg).big).to.equal("100,000 kg");
  });

  it("names the record a heaviest lift set", () => {
    const view = RecapCardView_of(
      { id: "lift:squat", lift: "squat", heaviest: evidence, e1rmByYear: [], badge: { kind: "since", year: 2021 } },
      kg
    );
    expect(view.big).to.equal("100 kg");
    expect(view.after).to.equal("3 reps, Mar 14");
    expect(view.chip).to.equal("Heaviest since 2021.");
    expect(view.art).to.equal("squat-top");
    expect(view.clip).to.deep.equal({ name: "squat-gray", repeat: true });
    const ever = RecapCardView_of(
      { id: "lift:squat", lift: "squat", heaviest: evidence, e1rmByYear: [], badge: { kind: "ever" } },
      kg
    );
    expect(ever.chip).to.equal("Heaviest ever.");
    const strongest = RecapCardView_of(
      {
        id: "lift:squat",
        lift: "squat",
        heaviest: evidence,
        e1rmByYear: [],
        badge: { kind: "ever" },
        badgeMetric: "e1rm",
      },
      kg
    );
    expect(strongest.chip).to.equal("Strongest ever.");
  });

  it("shows the rep PR lift's own dino and clip", () => {
    const view = RecapCardView_of(
      { id: "repPr", exercise: { id: "benchPress", equipment: "barbell" }, evidence, previousBestReps: 5 },
      lb
    );
    expect(view.art).to.equal("bench-top");
    expect(view.clip).to.deep.equal({ name: "bench-pale", repeat: true });
  });

  it("keeps the plate milestone in the unit it was reached in", () => {
    const card = { id: "plateMilestone" as const, exercise: { id: "squat" }, plates: 2, unit: "kg" as const, evidence };
    expect(RecapCardView_of(card, kg).big).to.equal("100 kg");
    expect(RecapCardView_of(card, lb).big).to.equal("100 kg");
    expect(RecapCardView_of({ ...card, unit: "lb" }, kg).big).to.equal("225 lb");
  });

  it("names the time of day by the middle of the window", () => {
    expect(RecapCardView_of({ id: "timeOfDay", fromHour: 5, share: 0.6, hourCounts: [] }, lb).title).to.equal(
      "Early bird"
    );
    expect(RecapCardView_of({ id: "timeOfDay", fromHour: 17, share: 0.6, hourCounts: [] }, lb).title).to.equal(
      "After-work lifter"
    );
    expect(RecapCardView_of({ id: "timeOfDay", fromHour: 21, share: 0.6, hourCounts: [] }, lb).sub).to.equal(
      "60% of your workouts started between 9 PM and 12 AM."
    );
  });

  it("shows hours under 10 with one decimal", () => {
    expect(RecapCardView_of({ id: "gymTime", hours: 7.25 }, lb).big).to.equal("7.3");
    expect(RecapCardView_of({ id: "gymTime", hours: 81.6 }, lb).big).to.equal("82");
  });

  it("builds the trading card in the lifter's unit, with the tier line only for Rare and Legendary", () => {
    const card = {
      id: "tradingCard" as const,
      rarity: "rare" as const,
      lifterType: "legDayLegend" as const,
      workouts: 148,
      level: 3,
      hours: 131.4,
      sets: 6210,
      prs: 27,
      top: { exercise: { id: "squat" }, sets: 6210 },
      move: { kind: "streak" as const, weeks: 22 },
    };
    const trading = RecapCardView_of(card, lb).trading;
    expect(trading?.name).to.equal("Leg Day Legend");
    expect(trading?.moves.map((m) => [m.name, m.value])).to.deep.equal([
      ["squat Mastery", "6,210"],
      ["Iron Streak", "22"],
    ]);
    expect(trading?.stats).to.deep.equal([
      { value: "131", label: "Hours" },
      { value: "6,210", label: "Sets" },
      { value: "27", label: "PRs" },
    ]);
    expect(trading?.footer[1]).to.equal("148/365 · Rare");
    expect(trading?.tierLine).to.equal("Rare: top 10% of Liftosaur lifters by workouts in 2026");
    const standard = RecapCardView_of({ ...card, rarity: "standard" }, kg).trading;
    expect(standard?.tierLine).to.equal(undefined);
    expect(standard?.stats[1]).to.deep.equal({ value: "6,210", label: "Sets" });
  });

  it("darkens the deck controls only on the light card themes", () => {
    const light: IRecapTheme[] = ["paper", "lilac", "pale"];
    expect(light.every(RecapCardView_isLight)).to.equal(true);
    expect(RecapCardView_isLight("deep")).to.equal(false);
    expect(RecapCardView_isLight("orange")).to.equal(false);
  });

  it("gives the workouts slide a calendar and its busiest month", () => {
    const dayCounts = Array(365).fill(0);
    dayCounts[160] = 2;
    dayCounts[10] = 1;
    const view = RecapCardView_of({ id: "workouts", count: 3, byYear: [], dayCounts }, lb);
    expect(view.calendar).to.deep.equal({ year: 2026, dayCounts });
    expect(view.sub).to.equal("Busiest month: June, 2 workouts");
  });

  it("flips the workouts card to workouts per year, bars from zero", () => {
    const dayCounts = Array(365).fill(0);
    const byYear = [
      { year: 2024, count: 50 },
      { year: 2025, count: 100 },
      { year: 2026, count: 80 },
    ];
    const view = RecapCardView_of({ id: "workouts", count: 80, byYear, dayCounts }, lb);
    expect(view.flip).to.deep.equal({
      title: "Workouts by year",
      hint: "Tap to see your years",
      bars: [
        { label: "'24", value: "50", height: 0.5, current: false },
        { label: "'25", value: "100", height: 1, current: false },
        { label: "'26", value: "80", height: 0.8, current: true },
      ],
    });
    const single = RecapCardView_of({ id: "workouts", count: 80, byYear: [byYear[2]], dayCounts }, lb);
    expect(single.flip).to.equal(undefined);
  });

  it("keeps a year without data on the flip side as an empty column", () => {
    const byYear = [
      { year: 2023, hours: 40 },
      { year: 2026, hours: 80 },
    ];
    const view = RecapCardView_of({ id: "restTime", hours: 80, byYear }, lb);
    expect(view.flip?.bars).to.deep.equal([
      { label: "'23", value: "40", height: 0.5, current: false },
      { label: "'24", value: "-", height: 0, current: false, missing: true },
      { label: "'25", value: "-", height: 0, current: false, missing: true },
      { label: "'26", value: "80", height: 1, current: true },
    ]);
  });

  it("marks estimated hours with a tilde on the flip side", () => {
    const byYear = [
      { year: 2025, hours: 57.7, estimated: true },
      { year: 2026, hours: 80 },
    ];
    const view = RecapCardView_of({ id: "restTime", hours: 80, byYear }, lb);
    expect(view.flip?.bars?.map((b) => b.value)).to.deep.equal(["~58", "80"]);
  });

  it("shrinks a long name until its longest word fits the width", () => {
    const font = RecapCardView_bigFont("Hyperextension Machine", 342);
    expect(font.fontSize).to.equal(Math.floor(342 / (14 * 0.68)));
    expect(RecapCardView_bigFont("Overhead Press", 342).fontSize).to.equal(44);
  });

  it("shows the debug gate as a pass or fail line", () => {
    const gate = { rule: "streak >= 4 wk", value: "2 wk", passed: false };
    const view = RecapCardView_of({ id: "streak", weeks: 2, startWeek: 0, trainedWeeks: [0, 1], gate }, lb);
    expect(view.debug).to.deep.equal({ text: "streak >= 4 wk · you: 2 wk", passed: false });
    expect(RecapCardView_of({ id: "gymTime", hours: 26 }, lb).debug).to.equal(undefined);
  });

  it("lays the streak out as a 52-week grid with the streak in orange", () => {
    const view = RecapCardView_of(
      { id: "streak", weeks: 4, startWeek: 9, trainedWeeks: [0, 9, 10, 11, 12, 51, 52] },
      lb
    );
    const rows = view.weekGrid!.rows;
    expect(rows.map((r) => r.label)).to.deep.equal(["Jan", "Apr", "Jul", "Oct"]);
    expect(rows.every((r) => r.cells.length === 13)).to.equal(true);
    const cells = rows.flatMap((r) => r.cells);
    expect(cells[0]).to.equal("trained");
    expect(cells[1]).to.equal("off");
    expect(cells.slice(9, 13)).to.deep.equal(["streak", "streak", "streak", "streak"]);
    expect(cells[51]).to.equal("trained");
    expect(view.sub).to.equal("You showed up 6 of 52 weeks. Orange is Mar 2 to Mar 29.");
  });

  it("scales hour bars to the busiest hour and marks the 3-hour peak, across midnight", () => {
    const hourCounts = Array(24).fill(0);
    hourCounts[23] = 4;
    hourCounts[0] = 2;
    const view = RecapCardView_of({ id: "timeOfDay", fromHour: 23, share: 0.6, hourCounts }, lb);
    expect(view.hours?.heights[23]).to.equal(1);
    expect(view.hours?.heights[0]).to.equal(0.5);
    expect(view.hours?.peak.map((p, h) => (p ? h : -1)).filter((h) => h >= 0)).to.deep.equal([0, 1, 23]);
  });

  it("opens the deck with an intro that drops the year and cannot be shared", () => {
    const views = RecapCardView_deck([{ id: "weekday", weekday: 1, share: 1 }], lb);
    expect(views.map((v) => v.key)).to.deep.equal(["intro", "weekday"]);
    expect(views[0].yearDrop).to.equal("2026");
    expect(views[0].noShare).to.equal(true);
    expect(views[1].noShare).to.equal(undefined);
  });

  it("asks to swipe up on every slide except the last", () => {
    const views = RecapCardView_deck(
      [
        { id: "weekday", weekday: 1, share: 1 },
        { id: "weekday", weekday: 2, share: 1 },
      ],
      lb
    );
    expect(views.map((v) => v.hint)).to.deep.equal(["Swipe up", "Swipe up", undefined]);
  });

  it("writes the short weekday on the calendar the dino holds", () => {
    const view = RecapCardView_of({ id: "weekday", weekday: 1, share: 1 }, lb);
    expect(view.big).to.equal("Monday");
    expect(view.artLabel?.text).to.equal("Mon");
  });

  it("writes the club weight on the rosette, also on the almost-there card", () => {
    const club = RecapCardView_of({ id: "club", totalLb: 1009, clubLb: 1000, isClose: false }, lb);
    expect(club.artLabel?.text).to.equal("1,000\nlb");
    const near = RecapCardView_of({ id: "club", totalLb: 960, clubLb: 1000, isClose: true }, lb);
    expect(near.artLabel?.text).to.equal("1,000\nlb");
  });

  it("shows up to 3 program cards, then how many more", () => {
    const programs = ["A", "B", "C", "D", "E"].map((name, i) => ({ name, weeks: 5 - i }));
    const view = RecapCardView_of({ id: "programs", programs }, lb);
    expect(view.programs?.cards.map((c) => c.name)).to.deep.equal(["A", "B", "C"]);
    expect(view.programs?.cards[0].weeks).to.equal("5 weeks");
    expect(view.programs?.more).to.equal("+ 2 more");
    expect(view.artLabel?.text).to.equal("A");
  });

  it("puts estimated 1RM bars by year on the back of a lift card, this year highlighted", () => {
    const view = RecapCardView_of(
      {
        id: "lift:squat",
        lift: "squat",
        heaviest: evidence,
        e1rmByYear: [
          { year: 2025, e1rmLb: 200 },
          { year: 2026, e1rmLb: 250 },
        ],
      },
      lb
    );
    expect(view.flip?.bars.map((b) => b.label)).to.deep.equal(["'25", "'26"]);
    expect(view.flip?.bars[1]).to.deep.include({ value: "250", height: 1, current: true });
    expect(view.flip?.bars[0].height).to.be.closeTo((200 - 160) / (250 - 160), 0.001);
  });

  it("shows the year summary as stat tiles, with the lifter type on the chip", () => {
    const view = RecapCardView_of(
      { id: "summary", workouts: 52, hours: 26, prs: 0, sets: 1240, streakWeeks: 10, lifterType: "armDayDino" },
      lb
    );
    expect(view.big).to.equal("52 workouts");
    expect(view.stats).to.deep.equal([
      { value: "26", label: "hours" },
      { value: "1,240", label: "sets" },
      { value: "10", label: "week streak" },
    ]);
    expect(view.chip).to.equal("Arm Day Dino");
    expect(view.sub).to.equal(undefined);
  });

  it("has no back side when the lift has only one year", () => {
    const view = RecapCardView_of(
      { id: "lift:squat", lift: "squat", heaviest: evidence, e1rmByYear: [{ year: 2026, e1rmLb: 250 }] },
      lb
    );
    expect(view.flip).to.equal(undefined);
  });

  it("hides the lifter type behind an egg", () => {
    const view = RecapCardView_of(
      { id: "lifterType", type: "armDayDino", shares: { legs: 0, push: 0, pull: 0, arms: 1 } },
      lb
    );
    expect(view.egg?.prompt).to.equal("What kind of lifter are you? Tap the egg.");
    expect(view.big).to.equal("Arm Day Dino");
  });
});
