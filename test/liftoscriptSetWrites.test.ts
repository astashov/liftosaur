import "mocha";
import { expect } from "chai";
import { LiftoscriptSetWrites_canWrite } from "../src/models/liftoscriptSetWrites";

describe("LiftoscriptSetWrites_canWrite", () => {
  it("writes any key to a set that is not completed", () => {
    expect(LiftoscriptSetWrites_canWrite("weights", false, 2, 1)).to.equal(true);
    expect(LiftoscriptSetWrites_canWrite("timers", false, 2, 1)).to.equal(true);
  });

  it("writes timers to the tapped completed set", () => {
    expect(LiftoscriptSetWrites_canWrite("timers", true, 2, 2)).to.equal(true);
  });

  it("keeps other keys of the tapped completed set locked", () => {
    for (const key of ["reps", "weights", "RPE", "minReps", "amraps", "setTime", "originalWeights"]) {
      expect(LiftoscriptSetWrites_canWrite(key, true, 2, 2), key).to.equal(false);
    }
  });

  it("keeps timers of another completed set locked", () => {
    expect(LiftoscriptSetWrites_canWrite("timers", true, 1, 2)).to.equal(false);
  });

  it("keeps every completed set locked on the run before any tap", () => {
    expect(LiftoscriptSetWrites_canWrite("timers", true, 1, 0)).to.equal(false);
  });
});
