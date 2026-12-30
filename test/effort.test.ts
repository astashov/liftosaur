import "mocha";
import { expect } from "chai";
import { ISet } from "../src/types";
import {
  Effort_canRate,
  Effort_closeness,
  Effort_convert,
  Effort_displaySetRir,
  Effort_print,
  Effort_printPreviousSet,
  Effort_promptedRpe,
  Effort_rate,
  Effort_rirAccessibilityLabel,
  Effort_rirChoices,
  Effort_rirLabel,
  Effort_scale,
  Effort_setToRate,
  Effort_zone,
} from "../src/models/effort";
import { Reps_setToDisplaySet } from "../src/models/set";
import { Settings_build } from "../src/models/settings";
import { SvgArc_fromTop } from "../src/utils/svgArc";
import { WorkoutSetResultColumn_build } from "../src/utils/workoutSetResultColumn";

function set(overrides: Partial<ISet> = {}): ISet {
  return { vtype: "set", index: 0, id: "s", reps: 8, completedReps: 8, isCompleted: true, ...overrides };
}

describe("Effort", () => {
  it("uses RPE until the user picks RIR", () => {
    const settings = Settings_build();
    expect(Effort_scale(settings)).to.equal("rpe");
    settings.workoutSettings.effortScale = "rir";
    expect(Effort_scale(settings)).to.equal("rir");
  });

  it("converts between the scales and prints both", () => {
    expect(Effort_convert(Effort_convert(7.5, "rir"), "rir")).to.equal(7.5);
    expect(Effort_convert(7.5, "rpe")).to.equal(7.5);
    expect(Effort_print(8, "rpe")).to.equal("@8");
    expect(Effort_print(7.5, "rir")).to.equal("2.5 RIR");
    expect(Effort_print(5, "rir")).to.equal("5 RIR");
  });

  it("labels, colors and fills the ring for each choice", () => {
    const rpes = Effort_rirChoices.map((rir) => Effort_convert(rir, "rir"));
    expect(rpes.map(Effort_rirLabel)).to.eql(["0", "1", "2", "3", "4", "5+"]);
    expect(rpes.map(Effort_zone)).to.eql(["failure", "near", "near", "moderate", "moderate", "far"]);
    expect(rpes.map(Effort_closeness)).to.eql([1, 0.8, 0.6, 0.4, 0.2, 0]);
    expect(Effort_rirLabel(3)).to.equal("5+");
    expect(Effort_zone(9.5)).to.equal("near");
  });

  it("sets the tapped value and clears it on the second tap", () => {
    const rated = Effort_rate(set(), 8);
    expect(rated.completedRpe).to.equal(8);
    expect(Effort_rate(rated, 9).completedRpe).to.equal(9);
    expect(Effort_rate(rated, 8).completedRpe).to.equal(undefined);
    expect(Effort_rate(set({ completedRpe: 3 }), 5).completedRpe).to.equal(undefined);
  });

  it("reads the ring out with the selected state", () => {
    expect(Effort_rirAccessibilityLabel(9, true)).to.equal("1 rep in reserve, selected");
    expect(Effort_rirAccessibilityLabel(5, false)).to.equal("5+ reps in reserve");
  });

  describe("set to rate", () => {
    it("is the set completed last, not the one lower in the list", () => {
      const sets = [set({ id: "a", timestamp: 20 }), set({ id: "b", timestamp: 10 }), set({ isCompleted: false })];
      expect(Effort_setToRate(sets)?.id).to.equal("a");
    });

    it("falls back to the order when sets have no timestamps", () => {
      expect(Effort_setToRate([set({ id: "a" }), set({ id: "b" })])?.id).to.equal("b");
    });

    it("goes away once that set is rated, and never goes back to an older set", () => {
      const sets = [set({ timestamp: 1 }), set({ timestamp: 2, completedRpe: 9 })];
      expect(Effort_setToRate(sets)).to.equal(undefined);
    });

    it("skips unfinished and timed sets", () => {
      expect(Effort_setToRate([set({ isCompleted: false })])).to.equal(undefined);
      expect(Effort_setToRate([set({ setTimer: 60 })])).to.equal(undefined);
      expect(Effort_canRate(set({ completedSetTimer: 45 }))).to.equal(false);
    });
  });

  it("prompts with the target, and with 0 RIR when there is none", () => {
    expect(Effort_promptedRpe(set({ rpe: 8 }), "rir")).to.equal(8);
    expect(Effort_promptedRpe(set({ rpe: 8, completedRpe: 9 }), "rir")).to.equal(9);
    expect(Effort_promptedRpe(set(), "rir")).to.equal(10);
    expect(Effort_promptedRpe(set(), "rpe")).to.equal(undefined);
  });

  describe("history", () => {
    const rir = (s: ISet, isNext: boolean): string | undefined =>
      Effort_displaySetRir(Reps_setToDisplaySet(s, isNext, "lb"), isNext);

    it("shows the logged RIR of a finished set, and nothing when it wasn't logged", () => {
      expect(rir(set({ rpe: 8, completedRpe: 9 }), false)).to.equal("1");
      expect(rir(set({ completedRpe: 5 }), false)).to.equal("5+");
      expect(rir(set({ rpe: 8 }), false)).to.equal(undefined);
    });

    it("shows the target RIR of an upcoming set", () => {
      expect(rir(set({ rpe: 8, isCompleted: false }), true)).to.equal("2");
    });

    it("marks effort as failed only when it is over a target", () => {
      const isFailed = (s: ISet): boolean | undefined => Reps_setToDisplaySet(s, false, "lb").isRpeFailed;
      expect(isFailed(set({ rpe: 8, completedRpe: 9 }))).to.equal(true);
      expect(isFailed(set({ rpe: 8, completedRpe: 8 }))).to.equal(false);
      expect(isFailed(set({ completedRpe: 9 }))).to.equal(false);
    });

    it("prints the previous set on both scales", () => {
      expect(Effort_printPreviousSet(set({ rpe: 7, completedRpe: 8 }), "rpe")).to.equal("@8+");
      expect(Effort_printPreviousSet(set({ rpe: 7 }), "rpe")).to.equal("@7");
      expect(Effort_printPreviousSet(set({ rpe: 7, completedRpe: 8 }), "rir")).to.equal("2 RIR");
      expect(Effort_printPreviousSet(set({ rpe: 7 }), "rir")).to.equal("");
    });
  });
});

describe("WorkoutSetResultColumn", () => {
  it("has no width on the RPE scale until a set has effort or time", () => {
    expect(WorkoutSetResultColumn_build([set({ rpe: 8 })], [], "rpe").widestText).to.equal("");
    const rated = WorkoutSetResultColumn_build([set({ completedRpe: 8.5 })], [], "rpe");
    expect(rated).to.eql({ label: "RPE", widestText: "@8.5", hasTime: false });
    const both = WorkoutSetResultColumn_build([set({ completedRpe: 8, completedSetTimer: 65 })], [], "rpe");
    expect(both).to.eql({ label: "RPE/Time", widestText: "RPE/Time", hasTime: true });
  });

  it("is always there on the RIR scale, except for timed exercises", () => {
    const unrated = WorkoutSetResultColumn_build([set()], [], "rir");
    expect(unrated).to.eql({ label: "RIR", widestText: "RIR", hasTime: false });
    expect(WorkoutSetResultColumn_build([set({ completedRpe: 7.5 })], [], "rir")).to.eql(unrated);
    expect(WorkoutSetResultColumn_build([set({ setTimer: 60 })], [], "rir").widestText).to.equal("");
    const timed = WorkoutSetResultColumn_build([set({ setTimer: 60, completedSetTimer: 60 })], [], "rir");
    expect(timed).to.eql({ label: "Time", widestText: "01:00", hasTime: true });
  });
});

describe("SvgArc", () => {
  it("starts at the top and goes clockwise", () => {
    expect(SvgArc_fromTop(12, 10, 0)).to.equal("");
    expect(SvgArc_fromTop(12, 10, 0.25)).to.equal("M12 2A10 10 0 0 1 22.000 12.000");
    expect(SvgArc_fromTop(12, 10, 0.75)).to.equal("M12 2A10 10 0 1 1 2.000 12.000");
  });
});
