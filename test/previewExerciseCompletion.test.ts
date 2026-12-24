import "mocha";
import { expect } from "chai";
import { PreviewExerciseCompletion_complete } from "../src/models/previewExerciseCompletion";
import { SetStatus_of } from "../src/models/setStatus";
import { Weight_build } from "../src/models/weight";
import { IHistoryEntry, ISet } from "../src/types";

const weight = Weight_build(100, "lb");

function set(overrides: Partial<ISet> = {}): ISet {
  return { vtype: "set", id: "id", index: 0, reps: 5, weight, isCompleted: false, ...overrides };
}

function entry(sets: ISet[], warmupSets: ISet[] = []): IHistoryEntry {
  return {
    vtype: "history_entry",
    id: "entry",
    index: 0,
    exercise: { id: "squat", equipment: "barbell" },
    sets,
    warmupSets,
  };
}

describe("PreviewExerciseCompletion_complete", () => {
  it("completes working and warmup sets with their planned values", () => {
    const result = PreviewExerciseCompletion_complete(entry([set()], [set({ reps: 3 })]));
    expect(result.sets[0]).to.deep.include({ isCompleted: true, completedReps: 5, completedWeight: weight });
    expect(result.warmupSets[0]).to.deep.include({ isCompleted: true, completedReps: 3, completedWeight: weight });
  });

  it("leaves sets without planned reps or weight alone", () => {
    const sets = [set({ reps: undefined }), set({ weight: undefined })];
    expect(PreviewExerciseCompletion_complete(entry(sets)).sets).to.eql(sets);
  });

  it("keeps the color a script gave to a completed set", () => {
    const red = set({ isCompleted: true, completedReps: 5, completedWeight: weight, statusOverride: -1 });
    const result = PreviewExerciseCompletion_complete(entry([red, set()]));
    expect(result.sets.map(SetStatus_of)).to.eql(["failed", "success"]);
  });

  it("does not change the given entry", () => {
    const original = entry([set()], [set()]);
    PreviewExerciseCompletion_complete(original);
    expect(original).to.eql(entry([set()], [set()]));
  });
});
