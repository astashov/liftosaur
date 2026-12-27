import "mocha";
import { expect } from "chai";
import { PlannerTestUtils_get } from "./utils/plannerTestUtils";
import { Program_nextHistoryRecord } from "../src/models/program";
import { Progress_finishWorkout } from "../src/models/progress";
import { Settings_build } from "../src/models/settings";
import { Stats_getEmpty } from "../src/models/stats";
import { Storage_getDefault } from "../src/models/storage";
import { Weight_build } from "../src/models/weight";
import { IExerciseData, IHistoryRecord, IProgram, IStorage } from "../src/types";

const exerciseData: IExerciseData = {
  squat_barbell: {
    rm1: Weight_build(200, "lb"),
    notes: "Low bar",
    warmups: [
      { numberOfSets: 1, reps: 5, percentage: 50 },
      { numberOfSets: 1, reps: 3, percentage: 80 },
    ],
  },
};

function buildWorkout(): { program: IProgram; progress: IHistoryRecord } {
  const { program } = PlannerTestUtils_get(
    `# Week 1\n## Day 1\nSquat / 1x5 100lb / 60s / progress: custom() {~ rm1 = 250lb ~}\n`
  );
  const progress = Program_nextHistoryRecord(program, Settings_build(), Stats_getEmpty(), 0);
  const entries = progress.entries.map((entry) => ({
    ...entry,
    sets: entry.sets.map((set) => ({ ...set, completedReps: 5, completedWeight: set.weight, isCompleted: true })),
  }));
  return { program, progress: { ...progress, entries } };
}

function buildStorage(overrides: Partial<IStorage>): IStorage {
  const storage = Storage_getDefault();
  return { ...storage, ...overrides, settings: { ...storage.settings, exerciseData } };
}

describe("Progress_finishWorkout exercise data", () => {
  it("stays the same after saving a past workout twice", () => {
    const { program, progress } = buildWorkout();
    const past = { ...progress, id: 100, startTime: 100, endTime: 200 };
    const once = Progress_finishWorkout([], buildStorage({ programs: [program], history: [past] }), past, false);
    const twice = Progress_finishWorkout([], once, past, false);
    expect(twice.settings.exerciseData).to.eql(exerciseData);
  });

  it("stays the same after finishing a workout whose program was deleted", () => {
    const { progress } = buildWorkout();
    const storage = Progress_finishWorkout([], buildStorage({ programs: [], progress: [progress] }), progress, false);
    expect(storage.settings.exerciseData).to.eql(exerciseData);
  });

  it("changes only the 1RM when a finish day script sets it", () => {
    const { program, progress } = buildWorkout();
    const storage = Progress_finishWorkout(
      [],
      buildStorage({ programs: [program], progress: [progress] }),
      progress,
      false
    );
    expect(storage.settings.exerciseData).to.eql({
      squat_barbell: { ...exerciseData.squat_barbell, rm1: Weight_build(250, "lb") },
    });
  });
});
