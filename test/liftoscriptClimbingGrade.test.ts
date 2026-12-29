import "mocha";
import { expect } from "chai";
import { ScriptRunner } from "../src/parser";
import { Progress_createEmptyScriptBindings, Progress_createScriptFunctions } from "../src/models/progress";
import { IProgramState, ISettings } from "../src/types";
import { Settings_build } from "../src/models/settings";

const settings: ISettings = Settings_build("lb");

function run(script: string, state: IProgramState = {}): ReturnType<ScriptRunner["execute"]> {
  return new ScriptRunner(
    script,
    state,
    {},
    {
      kind: "progress",
      mode: "planner",
      bindings: Progress_createEmptyScriptBindings({ day: 1, week: 1, dayInWeek: 1 }, settings),
      fns: Progress_createScriptFunctions(settings),
    },
    "lb",
    { unit: "lb", prints: [] }
  ).execute();
}

function persisted(state: IProgramState): IProgramState {
  return JSON.parse(JSON.stringify(state));
}

describe("Liftoscript climbing grades", () => {
  it("parses Hueco and YDS literals and compares them", () => {
    expect(run("V5 < V6")).to.equal(true);
    expect(run("V5 >= V6")).to.equal(false);
    expect(run("VB < V0")).to.equal(true);
    expect(run("YDS5.10a- < YDS5.10a")).to.equal(true);
    expect(run("YDS5.10a+ < YDS5.10b-")).to.equal(true);
    expect(run("YDS5.10a == YDS5.10a")).to.equal(true);
    expect(run("YDS5.9 < YDS5.10a-")).to.equal(true);
  });

  it("keeps plain decimal math working next to YDS-looking numbers", () => {
    expect(run("2.5-1")).to.equal(1.5);
    expect(run("5.5-1")).to.equal(4.5);
  });

  it("stores a grade in state as plain data and compares it", () => {
    const state: IProgramState = { grade: 0 };
    run("state.grade = V5", state);
    expect(state.grade).to.deep.equal({ scale: "hueco", text: "V5" });
    expect(run("state.grade >= V4", state)).to.equal(true);
  });

  it("reads a grade back from state after a save and reload", () => {
    const state: IProgramState = { grade: 0 };
    run("state.grade = YDS5.10c", state);
    const reloaded = persisted(state);
    expect(run("state.grade < YDS5.11a", reloaded)).to.equal(true);
    expect(run("state.grade > YDS5.10b", reloaded)).to.equal(true);
  });

  it("assigns grades to vars and compares them", () => {
    expect(run("var.g = V3\nvar.g < V4")).to.equal(true);
  });

  it("refuses arithmetic on grades", () => {
    expect(() => run("state.grade += V1", { grade: { scale: "hueco", text: "V1" } })).to.throw(
      "Climbing grades can't be used in arithmetic"
    );
    expect(() => run("V5 + 1")).to.throw("Climbing grades can't be used with '+'");
  });

  it("refuses to compare a grade with a number", () => {
    expect(() => run("V5 > 3")).to.throw("Climbing grades can only be compared with other climbing grades");
  });

  it("refuses to compare grades from different scales", () => {
    expect(() => run("V5 < YDS5.10a")).to.throw("they use different grade scales");
  });

  it("rejects a literal that is not on either scale", () => {
    expect(() => run("V99 > V1")).to.throw("Unknown climbing grade 'V99'");
  });
});
