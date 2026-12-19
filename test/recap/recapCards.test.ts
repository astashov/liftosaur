import "mocha";
import { expect } from "chai";
import {
  RecapCards_build,
  RecapCards_lifterType,
  RecapCards_rarity,
  RecapCards_recordLabel,
  RecapCards_tradingMove,
} from "../../src/models/recap/recapCards";
import { RecapDefinition_2026 } from "../../src/models/recap/recapDefinition";
import { RecapCalendar_firstWeekOrdinal } from "../../src/models/recap/recapCalendar";
import { IRecapCard, IRecapDefinition, IRecapFacts } from "../../src/models/recap/recapTypes";

function facts(overrides: Partial<IRecapFacts> = {}): IRecapFacts {
  return {
    definitionId: "2026",
    rulesVersion: RecapDefinition_2026.rulesVersion,
    byYear: { 2026: { workouts: 40, tonnageLb: 100000 } },
    timeByYear: {},
    prs: { countByYear: {}, days: [], best: [] },
    weekOrdinals: [],
    activeMinutes: 2400,
    restMinutes: 600,
    timestampShare: 1,
    hourCounts: Array(24).fill(0),
    dayCounts: Array(365).fill(0),
    weekdayWeeks: Array(7).fill(0),
    lifts: {},
    programs: [],
    groupSets: { arms: 10, legs: 10, push: 10, pull: 10, core: 0 },
    plateMilestones: {},
    outlierSetsDropped: 0,
    ...overrides,
  };
}

function ids(cards: IRecapCard[] | undefined): string[] {
  return (cards ?? []).map((c) => c.id);
}

function card<T extends IRecapCard["id"]>(
  cards: IRecapCard[] | undefined,
  id: T
): Extract<IRecapCard, { id: T }> | undefined {
  return (cards ?? []).find((c): c is Extract<IRecapCard, { id: T }> => c.id === id);
}

describe("RecapCards", () => {
  it("gives no deck under 10 workouts", () => {
    expect(
      RecapCards_build(facts({ byYear: { 2026: { workouts: 9, tonnageLb: 1 } } }), RecapDefinition_2026, "lb")
    ).to.equal(undefined);
  });

  it("finds the day the lifter crossed a lifetime milestone, and the total now", () => {
    const dayCounts = Array(365).fill(0);
    dayCounts[10] = 1;
    dayCounts[40] = 2;
    dayCounts[100] = 1;
    const f = facts({
      byYear: { 2025: { workouts: 98, tonnageLb: 1 }, 2026: { workouts: 40, tonnageLb: 1 } },
      dayCounts,
    });
    const lifetime = card(RecapCards_build(f, RecapDefinition_2026, "lb"), "lifetimeWorkouts");
    expect(lifetime?.milestone).to.equal(100);
    expect(lifetime?.total).to.equal(138);
    expect(lifetime?.crossedDayOfYear).to.equal(40);
  });

  it("refuses facts built under another definition", () => {
    expect(() => RecapCards_build(facts({ definitionId: "2025" }), RecapDefinition_2026, "lb")).to.throw();
  });

  describe("debug", () => {
    it("keeps a card under its threshold, with the rule and the value", () => {
      const f = facts({ weekOrdinals: [10, 11, 20] });
      expect(card(RecapCards_build(f, RecapDefinition_2026, "lb"), "streak")).to.equal(undefined);
      const streak = card(RecapCards_build(f, RecapDefinition_2026, "lb", true), "streak");
      expect(streak?.weeks).to.equal(2);
      expect(streak?.gate).to.deep.equal({ rule: "streak >= 4 wk", value: "2 wk", passed: false });
    });

    it("marks passing cards as passed and leaves gates off outside debug", () => {
      const f = facts({ weekOrdinals: [10, 11, 12, 13] });
      expect(card(RecapCards_build(f, RecapDefinition_2026, "lb", true), "streak")?.gate?.passed).to.equal(true);
      expect(card(RecapCards_build(f, RecapDefinition_2026, "lb"), "streak")?.gate).to.equal(undefined);
    });

    it("builds a deck under 10 workouts, and keeps failing cards off the trading card", () => {
      const f = facts({ byYear: { 2026: { workouts: 3, tonnageLb: 100 } }, weekOrdinals: [10, 11] });
      const cards = RecapCards_build(f, RecapDefinition_2026, "lb", true);
      expect(ids(cards)).to.include("streak");
      expect(card(cards, "tradingCard")?.move).to.deep.equal({ kind: "streak", weeks: 2 });
    });
  });

  it("always ends with lifter type, summary and the trading card", () => {
    const cards = ids(RecapCards_build(facts(), RecapDefinition_2026, "lb"));
    expect(cards.slice(-3)).to.deep.equal(["lifterType", "summary", "tradingCard"]);
  });

  describe("recordLabel", () => {
    it("says ever when every earlier year is lower", () => {
      expect(RecapCards_recordLabel({ 2024: 10, 2025: 20, 2026: 30 }, 2026)).to.deep.equal({ kind: "ever" });
    });
    it("says since YEAR when that year is 3+ years back", () => {
      expect(RecapCards_recordLabel({ 2020: 50, 2025: 20, 2026: 30 }, 2026)).to.deep.equal({
        kind: "since",
        year: 2020,
      });
    });
    it("says vs last year when only 2025 is beaten", () => {
      expect(RecapCards_recordLabel({ 2024: 50, 2025: 20, 2026: 30 }, 2026)).to.deep.equal({ kind: "vsLastYear" });
    });
    it("gives nothing without an earlier year", () => {
      expect(RecapCards_recordLabel({ 2026: 30 }, 2026)).to.equal(undefined);
    });
  });

  describe("streak and comeback", () => {
    it("shows a streak of 4+ weeks", () => {
      const cards = RecapCards_build(facts({ weekOrdinals: [10, 11, 12, 13, 20] }), RecapDefinition_2026, "lb");
      expect(card(cards, "streak")?.weeks).to.equal(4);
    });
    it("places the streak and trained weeks within the year, counting the week of Jan 1 as 0", () => {
      const jan1 = RecapCalendar_firstWeekOrdinal(2026);
      const weekOrdinals = [jan1, jan1 + 5, jan1 + 6, jan1 + 7, jan1 + 8, jan1 + 20];
      const cards = RecapCards_build(facts({ weekOrdinals }), RecapDefinition_2026, "lb");
      expect(card(cards, "streak")).to.deep.equal({
        id: "streak",
        weeks: 4,
        startWeek: 5,
        trainedWeeks: [0, 5, 6, 7, 8, 20],
      });
    });
    it("shows a comeback after a 4+ week break", () => {
      const cards = RecapCards_build(facts({ weekOrdinals: [1, 2, 10, 11, 12, 13] }), RecapDefinition_2026, "lb");
      expect(card(cards, "comeback")).to.deep.equal({ id: "comeback", breakWeeks: 7, runWeeks: 4 });
    });
    it("hides a comeback when the run after it is short", () => {
      const cards = RecapCards_build(facts({ weekOrdinals: [1, 2, 10, 11] }), RecapDefinition_2026, "lb");
      expect(card(cards, "comeback")).to.equal(undefined);
    });
  });

  describe("lifter type", () => {
    it("picks the group with the biggest ratio over its cutoff", () => {
      expect(
        RecapCards_lifterType(
          facts({ groupSets: { arms: 5, legs: 50, push: 30, pull: 15, core: 0 } }),
          RecapDefinition_2026
        )
      ).to.equal("legDayLegend");
    });
    it("is Balanced Beast under every cutoff", () => {
      expect(
        RecapCards_lifterType(
          facts({ groupSets: { arms: 20, legs: 30, push: 30, pull: 20, core: 5 } }),
          RecapDefinition_2026
        )
      ).to.equal("balancedBeast");
    });
  });

  it("sets rarity from workout cutoffs", () => {
    const definition: IRecapDefinition = {
      ...RecapDefinition_2026,
      cutoffs: { ...RecapDefinition_2026.cutoffs, rarity: { rareWorkouts: 50, legendaryWorkouts: 100 } },
    };
    expect(RecapCards_rarity(facts(), definition)).to.equal("standard");
    expect(RecapCards_rarity(facts({ byYear: { 2026: { workouts: 50, tonnageLb: 1 } } }), definition)).to.equal("rare");
    expect(RecapCards_rarity(facts({ byYear: { 2026: { workouts: 100, tonnageLb: 1 } } }), definition)).to.equal(
      "legendary"
    );
  });

  it("counts a value equal to the top-10% cutoff as top 10%", () => {
    const workouts = RecapDefinition_2026.cutoffs.top10.workouts;
    const cards = RecapCards_build(facts({ byYear: { 2026: { workouts, tonnageLb: 1 } } }), RecapDefinition_2026, "lb");
    expect(card(cards, "percentile")).to.deep.equal({ id: "percentile", metric: "workouts", value: workouts });
  });

  it("shows rest time only when 80% of sets have a time", () => {
    expect(card(RecapCards_build(facts({ timestampShare: 0.79 }), RecapDefinition_2026, "lb"), "restTime")).to.equal(
      undefined
    );
    expect(
      card(RecapCards_build(facts({ timestampShare: 0.8 }), RecapDefinition_2026, "lb"), "restTime")?.hours
    ).to.equal(10);
  });

  it("estimates rest in badly timed years from gym time and the rest share of well timed years", () => {
    const timeByYear = {
      2022: { activeMinutes: 6000, restMinutes: 4200, sets: 100, timedSets: 100 },
      2023: { activeMinutes: 4800, restMinutes: 1200, sets: 100, timedSets: 60 },
      2024: { activeMinutes: 3000, restMinutes: 0, sets: 100, timedSets: 0 },
      2025: { activeMinutes: 1200, restMinutes: 1080, sets: 100, timedSets: 79 },
      2026: { activeMinutes: 6000, restMinutes: 4800, sets: 100, timedSets: 80 },
    };
    const cards = RecapCards_build(facts({ timeByYear }), RecapDefinition_2026, "lb");
    expect(card(cards, "restTime")?.byYear).to.deep.equal([
      { year: 2022, hours: 70 },
      { year: 2023, hours: 60, estimated: true },
      { year: 2024, hours: 37.5, estimated: true },
      { year: 2025, hours: 18, estimated: true },
      { year: 2026, hours: 80 },
    ]);
  });

  it("shows tonnage vs last year at +10% when 2025 had 10+ workouts", () => {
    const cards = RecapCards_build(
      facts({ byYear: { 2025: { workouts: 30, tonnageLb: 80000 }, 2026: { workouts: 40, tonnageLb: 100000 } } }),
      RecapDefinition_2026,
      "lb"
    );
    expect(card(cards, "tonnage")?.vsLastYearPercent).to.equal(25);
  });

  it("skips tonnage vs last year when last year had no tonnage", () => {
    const cards = RecapCards_build(
      facts({ byYear: { 2025: { workouts: 30, tonnageLb: 0 }, 2026: { workouts: 40, tonnageLb: 100000 } } }),
      RecapDefinition_2026,
      "lb"
    );
    expect(card(cards, "tonnage")?.vsLastYearPercent).to.equal(undefined);
  });

  it("shows a lift card only with 5+ sessions, with its record badge", () => {
    const heaviest = { recordId: 1, date: 0, weightLb: 315, reps: 1 };
    const cards = RecapCards_build(
      facts({
        lifts: {
          squat: {
            sessionsByYear: { 2025: 20, 2026: 5 },
            heaviest,
            heaviestByYear: { 2025: 300, 2026: 315 },
            e1rmByYear: { 2025: 330, 2026: 340 },
            e1rm5ByYear: {},
          },
          benchPress: {
            sessionsByYear: { 2026: 4 },
            heaviest,
            heaviestByYear: { 2026: 225 },
            e1rmByYear: {},
            e1rm5ByYear: {},
          },
        },
      }),
      RecapDefinition_2026,
      "lb"
    );
    expect(ids(cards)).to.include("lift:squat");
    expect(ids(cards)).to.not.include("lift:benchPress");
    const squat = (cards ?? []).find((c) => c.id === "lift:squat");
    expect(squat != null && "badge" in squat ? squat.badge : undefined).to.deep.equal({ kind: "ever" });
    expect(squat != null && "badge" in squat ? squat.badgeMetric : undefined).to.equal("weight");
  });

  it("marks a lift badge as an e1RM record when the weight is not a record", () => {
    const cards = RecapCards_build(
      facts({
        lifts: {
          squat: {
            sessionsByYear: { 2025: 20, 2026: 5 },
            heaviest: { recordId: 1, date: 0, weightLb: 190, reps: 10 },
            heaviestByYear: { 2025: 200, 2026: 190 },
            e1rmByYear: { 2025: 200, 2026: 253 },
            e1rm5ByYear: {},
          },
        },
      }),
      RecapDefinition_2026,
      "lb"
    );
    const squat = (cards ?? []).find((c) => c.id === "lift:squat");
    expect(squat != null && "badge" in squat ? squat.badge : undefined).to.deep.equal({ kind: "ever" });
    expect(squat != null && "badge" in squat ? squat.badgeMetric : undefined).to.equal("e1rm");
  });

  it("shows the club the squat, bench and deadlift total crossed this year", () => {
    const lift = (before: number, now: number): IRecapFacts["lifts"]["squat"] => ({
      sessionsByYear: { 2026: 10 },
      heaviestByYear: {},
      e1rmByYear: {},
      e1rm5ByYear: { 2025: before, 2026: now },
    });
    const cards = RecapCards_build(
      facts({ lifts: { squat: lift(300, 350), benchPress: lift(200, 225), deadlift: lift(380, 440) } }),
      RecapDefinition_2026,
      "lb"
    );
    expect(card(cards, "club")).to.deep.equal({ id: "club", totalLb: 1015, clubLb: 1000, isClose: false });
  });

  it("puts the strongest achievement on the trading card: club, then plates, rep PR, progress, streak", () => {
    const squat = { id: "squat" };
    const evidence = { recordId: 1, date: 0, weightLb: 225, reps: 8 };
    const club: IRecapCard = { id: "club", totalLb: 1015, clubLb: 1000, isClose: false };
    const nearClub: IRecapCard = { id: "club", totalLb: 960, clubLb: 1000, isClose: true };
    const plates: IRecapCard = { id: "plateMilestone", exercise: squat, plates: 2, unit: "lb", evidence };
    const repPr: IRecapCard = { id: "repPr", exercise: squat, evidence, previousBestReps: 6 };
    const progress: IRecapCard = { id: "liftProgress", lift: "squat", growthPercent: 12, betterThanPercent: 75 };
    expect(RecapCards_tradingMove([progress, repPr, plates, club], 9).kind).to.equal("club");
    expect(RecapCards_tradingMove([progress, repPr, plates, nearClub], 9).kind).to.equal("plates");
    expect(RecapCards_tradingMove([progress, repPr], 9).kind).to.equal("repPr");
    expect(RecapCards_tradingMove([progress], 9).kind).to.equal("progress");
    expect(RecapCards_tradingMove([], 9)).to.deep.equal({ kind: "streak", weeks: 9 });
  });

  it("ends the deck with the trading card", () => {
    const cards = RecapCards_build(facts(), RecapDefinition_2026, "lb") ?? [];
    const last = cards[cards.length - 1];
    expect(last.id).to.equal("tradingCard");
  });
});
