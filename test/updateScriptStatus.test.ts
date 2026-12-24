import "mocha";
import { expect } from "chai";
import { PlannerTestUtils_get } from "./utils/plannerTestUtils";
import { Program_evaluate, Program_getFirstProgramExercise, Program_nextHistoryRecord } from "../src/models/program";
import {
  Progress_completeSetAction,
  Progress_createEmptyScriptBindings,
  Progress_createScriptFunctions,
} from "../src/models/progress";
import { SetStatus_of } from "../src/models/setStatus";
import { Settings_build } from "../src/models/settings";
import { Stats_getEmpty } from "../src/models/stats";
import { ScriptRunner } from "../src/parser";
import { IHistoryRecord, ISet } from "../src/types";

function squat(script: string): string {
  return `# Week 1
## Day 1
Squat / 3x5 100lb / update: custom() {~
${script}
~}
`;
}

function start(text: string): IHistoryRecord {
  const { program } = PlannerTestUtils_get(text);
  return Program_nextHistoryRecord(program, Settings_build(), Stats_getEmpty(), 1);
}

function editSet(progress: IHistoryRecord, setIndex: number, values: Partial<ISet>): IHistoryRecord {
  const entries = progress.entries.map((entry) => ({
    ...entry,
    sets: entry.sets.map((set, i) => (i === setIndex ? { ...set, ...values } : set)),
  }));
  return { ...progress, entries };
}

function tap(text: string, progress: IHistoryRecord, setIndex: number, completedReps?: number): IHistoryRecord {
  const { program } = PlannerTestUtils_get(text);
  const evaluatedProgram = Program_evaluate(program, Settings_build());
  const programExercise = Program_getFirstProgramExercise(evaluatedProgram, progress.entries[0].programExerciseId);
  return Progress_completeSetAction(
    [],
    Settings_build(),
    Stats_getEmpty(),
    completedReps != null ? editSet(progress, setIndex, { completedReps }) : progress,
    {
      type: "CompleteSetAction",
      entryIndex: 0,
      setIndex,
      programExercise,
      mode: "workout",
      forceUpdateEntryIndex: false,
      isExternal: false,
      isPlayground: false,
    },
    undefined
  );
}

function sets(progress: IHistoryRecord): ISet[] {
  return progress.entries[0].sets;
}

function validate(script: string, mode: "update" | "planner"): void {
  const settings = Settings_build();
  new ScriptRunner(
    script,
    {},
    {},
    {
      kind: "progress",
      mode,
      bindings: Progress_createEmptyScriptBindings({ day: 1, week: 1, dayInWeek: 1 }, settings),
      fns: Progress_createScriptFunctions(settings),
    },
    settings.units,
    { unit: settings.units, prints: [] }
  ).parse();
}

describe("update script status", function () {
  this.timeout(5000);

  it("colors only the set that was just tapped", () => {
    const text = squat("if (setIndex == 2) { status = -1 }");
    const progress = tap(text, tap(text, start(text), 0), 1);
    expect(sets(progress).map(SetStatus_of)).to.eql(["success", "failed", "not-finished"]);
  });

  it("does nothing on the run before any tap", () => {
    const progress = start(squat("status = -1"));
    expect(sets(progress).every((set) => set.statusOverride == null)).to.equal(true);
  });

  it("reads 0 until the script writes it, and reading alone keeps the automatic color", () => {
    const text = squat("if (status == 0 && completedReps[1] == 3) { status = 1 } if (status == 1) { status = -1 }");
    expect(sets(tap(text, start(text), 0, 3))[0].statusOverride).to.equal(-1);
    expect(sets(tap(text, start(text), 0))[0].statusOverride).to.equal(undefined);
  });

  it("keeps the color through edits, including one equal to the automatic color", () => {
    const text = squat("status = 1");
    const progress = editSet(tap(text, start(text), 0), 0, { completedReps: 1 });
    expect(SetStatus_of(sets(progress)[0])).to.equal("success");
  });

  it("follows edits when the script did not write status", () => {
    const text = squat("if (setIndex == 3) { status = 1 }");
    const progress = editSet(tap(text, start(text), 0), 0, { completedReps: 1 });
    expect(SetStatus_of(sets(progress)[0])).to.equal("failed");
  });

  it("decides again when the set is unticked and ticked", () => {
    const text = squat("if (setIndex > 0 && completedReps[setIndex] == 5) { status = -1 }");
    const red = tap(text, start(text), 0);
    expect(SetStatus_of(sets(red)[0])).to.equal("failed");
    const unticked = tap(text, red, 0);
    expect(sets(unticked)[0].statusOverride).to.equal(undefined);
    expect(SetStatus_of(sets(tap(text, unticked, 0, 8))[0])).to.equal("success");
  });

  it("lets the last set decide a total reps goal", () => {
    const text = squat(`
      if (setIndex > 0) {
        status = 1
        if (setIndex == numberOfSets && sum(completedReps) < 12) { status = -1 }
      }
    `);
    const twoSets = tap(text, tap(text, start(text), 0, 6), 1, 4);
    expect(sets(tap(text, twoSets, 2, 2)).map(SetStatus_of)).to.eql(["success", "success", "success"]);
    expect(sets(tap(text, twoSets, 2, 1)).map(SetStatus_of)).to.eql(["success", "success", "failed"]);
  });

  it("rejects an index and use outside of update scripts", () => {
    expect(() => validate("status = -1", "update")).not.to.throw();
    expect(() => validate("status[1] = -1", "update")).to.throw("status is not an array");
    expect(() => validate("if (status[1] == 1) { reps = 1 }", "update")).to.throw("status is not an array");
    expect(() => validate("status = -1", "planner")).to.throw("'status' can only be used in update scripts");
    expect(() => validate("if (status == 1) { reps = 1 }", "planner")).to.throw(
      "'status' can only be used in update scripts"
    );
  });
});
