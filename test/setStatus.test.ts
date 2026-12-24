import "mocha";
import { expect } from "chai";
import { SetStatus_clampValue, SetStatus_of, SetStatus_ofSets, SetStatus_override } from "../src/models/setStatus";
import { Reps_group } from "../src/models/set";
import { Weight_build } from "../src/models/weight";
import { ISet } from "../src/types";

function set(overrides: Partial<ISet> = {}): ISet {
  return {
    vtype: "set",
    id: "id",
    index: 0,
    minReps: 6,
    reps: 8,
    weight: Weight_build(100, "lb"),
    completedReps: 8,
    completedWeight: Weight_build(100, "lb"),
    isCompleted: true,
    ...overrides,
  };
}

const green = set();
const yellow = set({ completedReps: 6 });
const red = set({ completedReps: 5 });
const unticked = set({ isCompleted: false });

describe("SetStatus_of", () => {
  it("follows reps and weight without an override", () => {
    expect(SetStatus_of(green)).to.equal("success");
    expect(SetStatus_of(yellow)).to.equal("in-range");
    expect(SetStatus_of(red)).to.equal("failed");
  });

  it("is failed when reps are in range but the weight is below the target", () => {
    expect(SetStatus_of(set({ completedReps: 6, completedWeight: Weight_build(90, "lb") }))).to.equal("failed");
  });

  it("is not finished when unticked, even with values in range or an override", () => {
    expect(SetStatus_of(set({ completedReps: 6, isCompleted: false }))).to.equal("not-finished");
    expect(SetStatus_of(set({ isCompleted: false, statusOverride: 1 }))).to.equal("not-finished");
  });

  it("uses the override of a ticked set", () => {
    expect(SetStatus_of(set({ statusOverride: -1 }))).to.equal("failed");
    expect(SetStatus_of(set({ statusOverride: 0 }))).to.equal("in-range");
    expect(SetStatus_of(set({ completedReps: 1, statusOverride: 1 }))).to.equal("success");
  });
});

describe("SetStatus_ofSets", () => {
  it("takes the worst set", () => {
    expect(SetStatus_ofSets([green, green])).to.equal("success");
    expect(SetStatus_ofSets([green, yellow])).to.equal("in-range");
    expect(SetStatus_ofSets([red, yellow, green])).to.equal("failed");
    expect(SetStatus_ofSets([green, SetStatus_override(green, -1)])).to.equal("failed");
  });

  it("is not finished for no sets or any unticked set", () => {
    expect(SetStatus_ofSets([])).to.equal("not-finished");
    expect(SetStatus_ofSets([red, unticked])).to.equal("not-finished");
  });
});

describe("SetStatus_clampValue", () => {
  it("rounds and clamps", () => {
    expect([5, 0.6, 0.4, -0.4, -0.6, -7].map(SetStatus_clampValue)).to.eql([1, 1, 0, 0, -1, -1]);
  });
});

describe("Reps_group", () => {
  it("splits equal sets that have different colors", () => {
    expect(Reps_group([green, green, SetStatus_override(green, -1)]).map((g) => g.length)).to.eql([2, 1]);
  });
});
