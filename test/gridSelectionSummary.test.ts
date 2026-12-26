import "mocha";
import { expect } from "chai";
import { GridSelectionSummary_build } from "../src/components/editProgram/editProgramGrid/gridSelectionSummary";
import type {
  IGridSelectionPayload,
  IGridSelectionTarget,
} from "../src/components/editProgram/editProgramGrid/gridSelectionContext";
import { IProgramGridPlacement, ProgramGrid_build } from "../src/pages/planner/models/programGrid";
import { PlannerProgram_evaluateText } from "../src/pages/planner/models/plannerProgram";
import { Program_create, Program_evaluate } from "../src/models/program";
import { Settings_build } from "../src/models/settings";

const settings = Settings_build();
const planner = {
  vtype: "planner" as const,
  name: "P",
  weeks: PlannerProgram_evaluateText(`# Week 1
## Day 1
Squat / 3x5
Bench Press / 3x5
tmpl / used: none / 3x5 / progress: custom(goal: 5) {~ state.goal = 6 ~}
Deadlift / ...tmpl
Overhead Press / 3x5 / progress: custom() {~ weights += 5lb ~}
Bicep Curl / 3x5 / progress: lp(5lb)`),
};
const grid = ProgramGrid_build(Program_evaluate({ ...Program_create("P", "p"), planner }, settings), settings);
const [squat, bench] = grid.placements;

function payloadFor(target: IGridSelectionTarget, calls: string[]): IGridSelectionPayload {
  const log =
    (name: string) =>
    (arg?: unknown): void => {
      calls.push(`${name}:${JSON.stringify(arg)}`);
    };
  return {
    target,
    onEdit: (p) => log("edit")(p.key),
    onEditStateVars: (p) => log("editStateVars")(p.key),
    onDuplicate: (p) => log("duplicate")(p.key),
    onSwap: (p) => log("swap")(p.key),
    onDelete: (ps) => log("delete")(ps.length),
    onDuplicateDays: log("duplicateDays"),
    onDeleteDays: log("deleteDays"),
    onDuplicateWeek: log("duplicateWeek"),
    onDeleteWeek: log("deleteWeek"),
    onEditWeek: log("editWeek"),
    onEditDay: log("editDay"),
    onShowWeekStats: log("weekStats"),
    onShowDayStats: log("dayStats"),
    onShowExerciseStats: (p) => log("exerciseStats")(p.key),
    onClear: log("clear"),
  };
}

describe("GridSelectionSummary_build", () => {
  it("offers every exercise action for one exercise, with Edit enabled", () => {
    const calls: string[] = [];
    const summary = GridSelectionSummary_build(payloadFor({ kind: "exercises", placements: [squat] }, calls));
    expect(summary.label).to.contain("Squat");
    expect(summary.edit?.disabled).to.equal(false);
    expect(summary.actions.map((a) => a.label)).to.deep.equal([
      "Exercise stats",
      "Swap exercise",
      "Duplicate exercise",
      "Delete exercise",
    ]);
    summary.edit?.onPress();
    expect(calls).to.deep.equal([`edit:${JSON.stringify(squat.key)}`]);
  });

  it("leaves out exercise Edit when the host offers none, as the web planner does", () => {
    const payload = { ...payloadFor({ kind: "exercises", placements: [squat] }, []), onEdit: undefined };
    const summary = GridSelectionSummary_build(payload);
    expect(summary.edit).to.equal(undefined);
    expect(summary.actions.map((a) => a.label)).to.contain("Swap exercise");
  });

  describe("Edit state variables", () => {
    const label = "Edit state variables";
    const placement = (name: string): IProgramGridPlacement => grid.placements.find((p) => p.fullName === name)!;
    const labels = (payload: IGridSelectionPayload): string[] =>
      GridSelectionSummary_build(payload).actions.map((a) => a.label);

    it("comes first for an exercise that inherits its variables from a template", () => {
      const calls: string[] = [];
      const deadlift = placement("Deadlift");
      const summary = GridSelectionSummary_build(payloadFor({ kind: "exercises", placements: [deadlift] }, calls));
      expect(summary.actions[0].label).to.equal(label);
      summary.actions[0].onPress();
      expect(calls).to.deep.equal([`editStateVars:${JSON.stringify(deadlift.key)}`]);
    });

    it("is offered for the template itself", () => {
      expect(labels(payloadFor({ kind: "exercises", placements: [placement("tmpl")] }, []))).to.contain(label);
    });

    it("is left out without custom progress variables", () => {
      for (const name of ["Squat", "Overhead Press", "Bicep Curl"]) {
        expect(labels(payloadFor({ kind: "exercises", placements: [placement(name)] }, []))).to.not.contain(label);
      }
    });

    it("is left out for several exercises, and when the host offers none, as the web planner does", () => {
      const deadlift = placement("Deadlift");
      expect(labels(payloadFor({ kind: "exercises", placements: [deadlift, squat] }, []))).to.not.contain(label);
      const payload = payloadFor({ kind: "exercises", placements: [deadlift] }, []);
      expect(labels({ ...payload, onEditStateVars: undefined })).to.not.contain(label);
    });
  });

  it("only offers delete for several exercises, and disables Edit", () => {
    const summary = GridSelectionSummary_build(payloadFor({ kind: "exercises", placements: [squat, bench] }, []));
    expect(summary.edit?.disabled).to.equal(true);
    expect(summary.actions.map((a) => a.label)).to.deep.equal(["Delete exercises"]);
    expect(summary.label).to.contain(", ");
  });

  it("offers week actions for a week", () => {
    const calls: string[] = [];
    const summary = GridSelectionSummary_build(payloadFor({ kind: "week", weekIndex: 0, name: "Week 1" }, calls));
    expect(summary.edit?.label).to.equal("Edit week");
    expect(summary.actions.map((a) => a.label)).to.deep.equal(["Week stats", "Duplicate week", "Delete week"]);
    expect(summary.actions[2].isDestructive).to.equal(true);
    summary.actions[1].onPress();
    expect(calls).to.deep.equal(["duplicateWeek:0"]);
  });

  it("drops day stats and day edit for several days", () => {
    const summary = GridSelectionSummary_build(
      payloadFor({ kind: "day", rowIndexes: [0, 1], name: "Day 1", placements: [] }, [])
    );
    expect(summary.edit?.disabled).to.equal(true);
    expect(summary.actions.map((a) => a.label)).to.deep.equal(["Duplicate days", "Delete days"]);
  });

  it("leaves out the stats actions where the stats already show next to the selection", () => {
    const noStats = { includeStats: false };
    const exercise = GridSelectionSummary_build(payloadFor({ kind: "exercises", placements: [squat] }, []), noStats);
    const week = GridSelectionSummary_build(payloadFor({ kind: "week", weekIndex: 0, name: "Week 1" }, []), noStats);
    const day = GridSelectionSummary_build(
      payloadFor({ kind: "day", rowIndexes: [0], name: "Day 1", placements: [] }, []),
      noStats
    );
    expect(exercise.actions.map((a) => a.label)).to.deep.equal([
      "Swap exercise",
      "Duplicate exercise",
      "Delete exercise",
    ]);
    expect(week.actions.map((a) => a.label)).to.deep.equal(["Duplicate week", "Delete week"]);
    expect(day.actions.map((a) => a.label)).to.deep.equal(["Duplicate day", "Delete day"]);
  });
});
