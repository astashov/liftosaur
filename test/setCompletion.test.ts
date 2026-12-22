import "mocha";
import { expect } from "chai";
import { SetCompletion_change } from "../src/models/setCompletion";

describe("setCompletion", () => {
  it("reports completing and uncompleting", () => {
    expect(SetCompletion_change(false, true)).to.equal("completed");
    expect(SetCompletion_change(true, false)).to.equal("uncompleted");
  });

  it("reports nothing when the state stays", () => {
    expect(SetCompletion_change(true, true)).to.equal("none");
    expect(SetCompletion_change(false, false)).to.equal("none");
  });

  it("reports nothing on the first render of an already completed set", () => {
    expect(SetCompletion_change(undefined, true)).to.equal("none");
  });
});
