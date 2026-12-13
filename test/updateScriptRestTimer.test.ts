import "mocha";
import { expect } from "chai";
import { PlannerTestUtils_get } from "./utils/plannerTestUtils";
import { Program_evaluate, Program_getFirstProgramExercise, Program_nextHistoryRecord } from "../src/models/program";
import { Progress_completeSetAction } from "../src/models/progress";
import { Settings_build } from "../src/models/settings";
import { Stats_getEmpty } from "../src/models/stats";
import { IHistoryRecord } from "../src/types";
import { INativeEffect } from "../src/models/nativeEffects";

function curl(script: string, sets: string = "3x3-5"): string {
  return `# Week 1
## Day 1
Bicep Curl / ${sets} 30lb 180s / update: custom() {~
${script}
~}
`;
}

const restPerMissedRep = curl(`
  if (setIndex > 0) {
    timers[setIndex] = 180 + 60 * (reps[setIndex] - completedReps[setIndex])
  }
`);

function start(text: string): IHistoryRecord {
  const { program } = PlannerTestUtils_get(text);
  return Program_nextHistoryRecord(program, Settings_build(), Stats_getEmpty(), 1);
}

function tap(
  text: string,
  progress: IHistoryRecord,
  setIndex: number,
  completedReps?: number,
  effects: INativeEffect[] = []
): IHistoryRecord {
  const { program } = PlannerTestUtils_get(text);
  const evaluatedProgram = Program_evaluate(program, Settings_build());
  const programExercise = Program_getFirstProgramExercise(evaluatedProgram, progress.entries[0].programExerciseId);
  if (completedReps != null) {
    progress.entries[0].sets[setIndex].completedReps = completedReps;
  }
  return Progress_completeSetAction(
    effects,
    Settings_build(),
    Stats_getEmpty(),
    progress,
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

describe("update script rest timer", function () {
  this.timeout(5000);

  it("changes the rest after the set that was just tapped", () => {
    const progress = tap(restPerMissedRep, start(restPerMissedRep), 0, 3);
    expect(progress.entries[0].sets[0].timer).to.equal(300);
    expect(progress.timer).to.equal(300);
    expect(progress.entries[0].sets[1].timer).to.equal(180);
  });

  it("keeps the program rest when the set hit the top of the range", () => {
    const progress = tap(restPerMissedRep, start(restPerMissedRep), 0, 5);
    expect(progress.entries[0].sets[0].timer).to.equal(180);
    expect(progress.timer).to.equal(180);
  });

  it("ignores writes to other fields of the tapped set", () => {
    const text = curl(
      `
  if (setIndex == 1) {
    reps[1] = 8
    weights[1] = 50lb
    timers[1] = 240
  }
`,
      "3x5"
    );
    const set = tap(text, start(text), 0).entries[0].sets[0];
    expect(set.reps).to.equal(5);
    expect(set.weight?.value).to.equal(30);
    expect(set.timer).to.equal(240);
  });

  it("keeps an earlier completed set locked when the script writes every timer", () => {
    const text = curl(
      `
  if (setIndex == 2) {
    timers = 120
  }
`,
      "3x5"
    );
    const progress = tap(text, tap(text, start(text), 0), 1);
    expect(progress.entries[0].sets.map((s) => s.timer)).to.eql([180, 120, 120]);
  });

  it("never changes the rest of an earlier completed set", () => {
    const afterFirst = tap(restPerMissedRep, start(restPerMissedRep), 0, 3);
    const afterSecond = tap(restPerMissedRep, afterFirst, 1, 4);
    expect(afterSecond.entries[0].sets[0].timer).to.equal(300);
    expect(afterSecond.entries[0].sets[1].timer).to.equal(240);
    expect(afterSecond.timer).to.equal(240);
  });

  it("stops the running rest and its notification when the tapped set's rest becomes 0", () => {
    const text = curl(
      `
  if (setIndex == 2) {
    timers[setIndex] = 0
  }
`,
      "3x5"
    );
    const afterFirst = tap(text, start(text), 0);
    expect(afterFirst.timer).to.equal(180);
    const effects: INativeEffect[] = [];
    const afterSecond = tap(text, afterFirst, 1, undefined, effects);
    expect(afterSecond.timer).to.equal(undefined);
    expect(afterSecond.timerSince).to.equal(undefined);
    expect(effects.map((e) => e.type)).to.include("stopTimer");
  });
});
