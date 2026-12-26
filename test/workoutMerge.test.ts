import "mocha";
import { expect } from "chai";
import { PlannerTestUtils_get } from "./utils/plannerTestUtils";
import { Program_nextHistoryRecord } from "../src/models/program";
import { Settings_build } from "../src/models/settings";
import { Stats_getEmpty } from "../src/models/stats";
import { WorkoutMerge_change, WorkoutMerge_effects } from "../src/models/workoutMerge";
import { IHistoryRecord } from "../src/types";

(globalThis as unknown as { __HOST__: string }).__HOST__ = "https://www.liftosaur.com";

function workout(startTime: number, timer?: number): IHistoryRecord {
  const { program } = PlannerTestUtils_get(`# Week 1\n## Day 1\nSquat / 3x5 100lb / 60s\n`);
  return { ...Program_nextHistoryRecord(program, Settings_build(), Stats_getEmpty(), 0), startTime, timer };
}

const a = workout(100, 60);
const b = workout(200);
const bResting = workout(200, 90);

describe("Workout merge", () => {
  it("does nothing when there was no workout", () => {
    expect(WorkoutMerge_change({ progress: [] }, { progress: [] })).to.equal("none");
    expect(WorkoutMerge_change({ progress: [] }, { progress: [a] })).to.equal("none");
    expect(WorkoutMerge_effects({ progress: [] }, { progress: [a] })).to.eql([]);
  });

  it("does nothing when the merge only edits the workout", () => {
    const edited = { ...a, notes: "from the other phone" };
    expect(WorkoutMerge_change({ progress: [a] }, { progress: [edited] })).to.equal("none");
    expect(WorkoutMerge_effects({ progress: [a] }, { progress: [edited] })).to.eql([]);
  });

  it("keeps a live workout that the merge moved behind another one", () => {
    expect(WorkoutMerge_change({ progress: [b] }, { progress: [a, b] })).to.equal("none");
    expect(WorkoutMerge_effects({ progress: [b] }, { progress: [a, b] })).to.eql([]);
  });

  it("discards the workout when the merge leaves none", () => {
    expect(WorkoutMerge_change({ progress: [a] }, { progress: [] })).to.equal("ended");
    expect(WorkoutMerge_effects({ progress: [a] }, { progress: [] })).to.eql([{ type: "discardWorkout" }]);
  });

  it("stops the old rest timer when the new workout has none", () => {
    expect(WorkoutMerge_change({ progress: [a] }, { progress: [b] })).to.equal("replaced");
    expect(WorkoutMerge_effects({ progress: [a] }, { progress: [b] })).to.eql([{ type: "stopTimer" }]);
  });

  it("keeps the rest timer of the workout that stays", () => {
    expect(WorkoutMerge_change({ progress: [a, bResting] }, { progress: [bResting] })).to.equal("replaced");
    expect(WorkoutMerge_effects({ progress: [a, bResting] }, { progress: [bResting] })).to.eql([]);
  });
});
