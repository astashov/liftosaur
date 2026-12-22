import "mocha";
import { expect } from "chai";
import { fxEntry, fxRecord, fxSet } from "../liftographFixtures";
import { IHistoryEntry, IHistoryRecord, ISet } from "../../src/types";
import {
  RecapFacts_finish,
  RecapFacts_fold,
  RecapFacts_start,
  RecapFacts_step,
  RecapFacts_workoutTime,
} from "../../src/models/recap/recapFacts";
import { RecapCalendar_utc } from "../../src/models/recap/recapCalendar";
import { RecapDefinition_2026 } from "../../src/models/recap/recapDefinition";
import { IRecapContext } from "../../src/models/recap/recapTypes";

const ctx: IRecapContext = {
  localTime: RecapCalendar_utc(),
  groupsOf: (exercise) => (exercise.id === "squat" ? ["legs"] : exercise.id === "benchPress" ? ["push"] : undefined),
};
const MIN = 60 * 1000;

function at(year: number, month: number, day: number, hour: number = 10): Date {
  return new Date(Date.UTC(year, month - 1, day, hour));
}

function timed(set: ISet, time: number): ISet {
  return { ...set, timestamp: time };
}

function workout(date: Date, entries: IHistoryEntry[], durationMin: number = 60): IHistoryRecord {
  return fxRecord(date, entries, { durationMin });
}

function squats(date: Date, weight: number, reps: number, sets: number = 1): IHistoryRecord {
  return workout(date, [
    fxEntry(
      "squat",
      Array.from({ length: sets }, () => fxSet(weight, reps))
    ),
  ]);
}

describe("RecapFacts", () => {
  describe("day counts", () => {
    it("counts workouts per local day of the recap year only", () => {
      const facts = RecapFacts_fold(
        [
          squats(at(2025, 12, 31), 100, 5),
          squats(at(2026, 1, 1, 8), 100, 5),
          squats(at(2026, 1, 1, 18), 100, 5),
          squats(at(2026, 3, 2), 100, 5),
          squats(at(2026, 12, 31, 23), 100, 5),
        ],
        RecapDefinition_2026,
        ctx
      );
      expect(facts.dayCounts.length).to.equal(365);
      expect(facts.dayCounts[0]).to.equal(2);
      expect(facts.dayCounts[31 + 28 + 1]).to.equal(1);
      expect(facts.dayCounts[364]).to.equal(1);
      expect(facts.dayCounts.reduce((a, b) => a + b, 0)).to.equal(4);
    });

    it("has 366 days in a leap year", () => {
      const facts = RecapFacts_fold(
        [squats(at(2028, 12, 31), 100, 5)],
        { ...RecapDefinition_2026, id: "2028", year: 2028 },
        ctx
      );
      expect(facts.dayCounts.length).to.equal(366);
      expect(facts.dayCounts[365]).to.equal(1);
    });
  });

  describe("which records count", () => {
    it("drops workouts under 5 minutes", () => {
      const facts = RecapFacts_fold(
        [workout(at(2026, 3, 1), [fxEntry("squat", [fxSet(100, 5)])], 3), squats(at(2026, 3, 2), 100, 5)],
        RecapDefinition_2026,
        ctx
      );
      expect(facts.byYear[2026].workouts).to.equal(1);
    });

    it("keeps imported workouts whose sets share one time", () => {
      const start = at(2026, 3, 1).getTime();
      const sets = [timed(fxSet(100, 5), start), timed(fxSet(100, 5), start), timed(fxSet(100, 5), start)];
      const hevy = workout(at(2026, 3, 1), [fxEntry("squat", sets)], 50);
      const csv = workout(
        at(2026, 3, 2),
        [
          fxEntry(
            "squat",
            sets.map((s) => ({ ...s, timestamp: undefined }))
          ),
        ],
        0
      );
      const facts = RecapFacts_fold([hevy, csv], RecapDefinition_2026, { ...ctx, restTimerSeconds: 120 });
      expect(facts.byYear[2026].workouts).to.equal(2);
      expect(facts.activeMinutes).to.be.closeTo(50 + 8.75, 0.001);
      expect(facts.restMinutes).to.be.closeTo((50 * 360) / 525 + 6, 0.001);
      expect(facts.timestampShare).to.equal(0);
      expect(facts.longestWorkout?.minutes).to.equal(50);
    });

    it("ignores workouts after the recap year", () => {
      const facts = RecapFacts_fold(
        [squats(at(2026, 12, 31, 23), 100, 5), squats(at(2027, 1, 1, 1), 100, 5)],
        RecapDefinition_2026,
        ctx
      );
      expect(facts.byYear[2026].workouts).to.equal(1);
      expect(facts.byYear[2027]).to.equal(undefined);
    });

    it("gives the same facts for shuffled input", () => {
      const records = [
        squats(at(2025, 6, 1), 200, 5),
        squats(at(2026, 1, 5), 210, 5),
        squats(at(2026, 2, 5), 220, 5),
        squats(at(2026, 3, 5), 230, 5),
      ];
      const sorted = RecapFacts_fold(records, RecapDefinition_2026, ctx);
      const shuffled = RecapFacts_fold([records[3], records[0], records[2], records[1]], RecapDefinition_2026, ctx);
      expect(shuffled).to.deep.equal(sorted);
    });
  });

  describe("workout length", () => {
    it("sums active segments plus 3 minutes each", () => {
      const start = at(2026, 3, 1).getTime();
      const record = workout(at(2026, 3, 1), [
        fxEntry("squat", [
          timed(fxSet(100, 5), start),
          timed(fxSet(100, 5), start + 20 * MIN),
          timed(fxSet(100, 5), start + 120 * MIN),
          timed(fxSet(100, 5), start + 130 * MIN),
        ]),
      ]);
      expect(RecapFacts_workoutTime(record).minutes).to.equal(20 + 3 + 10 + 3);
    });

    it("falls back to start and end time up to 4 hours", () => {
      expect(RecapFacts_workoutTime(workout(at(2026, 3, 1), [], 45)).minutes).to.equal(45);
      expect(RecapFacts_workoutTime(workout(at(2026, 3, 1), [], 300)).minutes).to.equal(undefined);
    });

    it("splits the start-to-end length into work and rest like the program estimate", () => {
      const time = RecapFacts_workoutTime(workout(at(2026, 3, 1), [fxEntry("squat", [fxSet(100, 5)])], 35), 120);
      expect(time).to.deep.equal({
        minutes: 35,
        restMinutes: (35 * 120) / 175,
        hasSetTimes: false,
        isEstimated: false,
      });
    });

    it("estimates a workout with no usable length from its sets and the rest timer", () => {
      const sets = [fxSet(100, 5), fxSet(100, 5)];
      const forgotten = RecapFacts_workoutTime(workout(at(2026, 3, 1), [fxEntry("squat", sets)], 600), 120);
      expect(forgotten).to.deep.equal({ minutes: 350 / 60, restMinutes: 4, hasSetTimes: false, isEstimated: true });
    });

    it("keeps an estimated workout under 5 minutes", () => {
      const record = workout(at(2026, 3, 1), [fxEntry("squat", [fxSet(100, 5)])], 0);
      const facts = RecapFacts_fold([record], RecapDefinition_2026, { ...ctx, restTimerSeconds: 60 });
      expect(facts.byYear[2026].workouts).to.equal(1);
      expect(facts.activeMinutes).to.be.closeTo(115 / 60, 0.001);
      expect(facts.longestWorkout).to.equal(undefined);
    });

    it("subtracts 30 seconds per set from rest and caps a gap at 10 minutes", () => {
      const start = at(2026, 3, 1).getTime();
      const record = workout(at(2026, 3, 1), [
        fxEntry("squat", [
          timed(fxSet(100, 5), start),
          timed(fxSet(100, 5), start + 3 * MIN),
          timed(fxSet(100, 5), start + 33 * MIN),
        ]),
      ]);
      const facts = RecapFacts_fold([record], RecapDefinition_2026, ctx);
      expect(facts.restMinutes).to.equal(2.5 + 9.5);
      expect(facts.longestWorkout?.minutes).to.equal(36);
    });
  });

  describe("tonnage", () => {
    it("counts both sides of a unilateral set", () => {
      const set: ISet = { ...fxSet(50, 10), isUnilateral: true, completedRepsLeft: 8 };
      const facts = RecapFacts_fold([workout(at(2026, 3, 1), [fxEntry("lunge", [set])])], RecapDefinition_2026, ctx);
      expect(facts.byYear[2026].tonnageLb).to.equal(900);
    });

    it("converts kg with no rounding", () => {
      const facts = RecapFacts_fold(
        [workout(at(2026, 3, 1), [fxEntry("squat", [fxSet(100, 1, { unit: "kg" })])])],
        RecapDefinition_2026,
        ctx
      );
      expect(facts.byYear[2026].tonnageLb).to.be.closeTo(220.462, 1e-9);
    });
  });

  describe("lifts", () => {
    it("counts one session per workout even with duplicate entries", () => {
      const record = workout(at(2026, 3, 1), [
        fxEntry("squat", [fxSet(100, 5)]),
        fxEntry("squat", [fxSet(110, 5)]),
        fxEntry("squat", [fxSet(120, undefined)]),
      ]);
      const facts = RecapFacts_fold([record], RecapDefinition_2026, ctx);
      expect(facts.lifts.squat?.sessionsByYear[2026]).to.equal(1);
    });

    it("skips non-barbell variants of big lifts", () => {
      const record = workout(at(2026, 3, 1), [fxEntry("squat", [fxSet(100, 5)], { equipment: "dumbbell" })]);
      expect(RecapFacts_fold([record], RecapDefinition_2026, ctx).lifts.squat).to.equal(undefined);
    });

    it("drops a set twice as strong as the best of the previous 8 weeks", () => {
      const facts = RecapFacts_fold(
        [squats(at(2026, 3, 1), 200, 5), squats(at(2026, 3, 15), 450, 5)],
        RecapDefinition_2026,
        ctx
      );
      expect(facts.outlierSetsDropped).to.equal(1);
      expect(facts.lifts.squat?.heaviest?.weightLb).to.equal(200);
      expect(facts.byYear[2026].tonnageLb).to.equal(1000 + 2250);
    });

    it("keeps a real jump of 50% in two weeks", () => {
      const facts = RecapFacts_fold(
        [squats(at(2026, 3, 1), 200, 5), squats(at(2026, 3, 15), 300, 5)],
        RecapDefinition_2026,
        ctx
      );
      expect(facts.outlierSetsDropped).to.equal(0);
      expect(facts.lifts.squat?.heaviest?.weightLb).to.equal(300);
    });

    it("accepts a heavy set with no earlier set in the window", () => {
      const facts = RecapFacts_fold(
        [squats(at(2026, 1, 1), 200, 5), squats(at(2026, 4, 1), 300, 5)],
        RecapDefinition_2026,
        ctx
      );
      expect(facts.outlierSetsDropped).to.equal(0);
      expect(facts.lifts.squat?.heaviest?.weightLb).to.equal(300);
    });

    it("finds a rep PR with its evidence", () => {
      const prSession = squats(at(2026, 5, 1), 225, 7);
      const facts = RecapFacts_fold(
        [
          squats(at(2025, 6, 1), 225, 5),
          squats(at(2026, 3, 1), 225, 5),
          squats(at(2026, 3, 8), 225, 5),
          squats(at(2026, 3, 15), 225, 5),
          squats(at(2026, 3, 22), 225, 5),
          prSession,
        ],
        RecapDefinition_2026,
        ctx
      );
      expect(facts.repPr?.evidence.reps).to.equal(7);
      expect(facts.repPr?.evidence.recordId).to.equal(prSession.id);
      expect(facts.repPr?.previousBestReps).to.equal(5);
    });

    it("finds a plate milestone after the first session of the year", () => {
      const cross = squats(at(2026, 4, 1), 230, 3);
      const facts = RecapFacts_fold(
        [squats(at(2025, 6, 1), 200, 5), squats(at(2026, 3, 1), 205, 5), cross],
        RecapDefinition_2026,
        ctx
      );
      expect(facts.plateMilestones.lb?.plates).to.equal(2);
      expect(facts.plateMilestones.lb?.evidence.recordId).to.equal(cross.id);
      expect(facts.plateMilestones.kg?.plates).to.equal(2);
    });

    it("ignores plates crossed in the first session of the year", () => {
      const facts = RecapFacts_fold(
        [squats(at(2026, 3, 1), 230, 3), squats(at(2026, 4, 1), 230, 3)],
        RecapDefinition_2026,
        ctx
      );
      expect(facts.plateMilestones.lb).to.equal(undefined);
    });
  });

  describe("calendar", () => {
    it("starts weeks on Monday", () => {
      const facts = RecapFacts_fold(
        [squats(at(2026, 1, 4), 100, 5), squats(at(2026, 1, 5), 100, 5), squats(at(2026, 1, 11), 100, 5)],
        RecapDefinition_2026,
        ctx
      );
      expect(facts.weekOrdinals).to.have.length(2);
      expect(facts.weekOrdinals[1] - facts.weekOrdinals[0]).to.equal(1);
    });
  });

  it("gives the same facts in chunks as in one pass", () => {
    const records = Array.from({ length: 30 }, (_, i) => squats(at(2026, 1 + (i % 12), 1 + i), 100 + i, 5));
    let clock = 0;
    const fold = RecapFacts_start(records, RecapDefinition_2026, ctx);
    let steps = 0;
    while (
      !RecapFacts_step(fold, 2, () => {
        clock += 1;
        return clock - 1;
      })
    ) {
      steps += 1;
    }
    expect(steps).to.be.greaterThan(1);
    expect(RecapFacts_finish(fold)).to.deep.equal(RecapFacts_fold(records, RecapDefinition_2026, ctx));
  });
});
