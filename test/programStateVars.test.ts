import "mocha";
import { expect } from "chai";
import { PlannerTestUtils_get } from "./utils/plannerTestUtils";
import { Settings_build } from "../src/models/settings";
import { Program_evaluate, Program_getAllProgramExercises } from "../src/models/program";
import {
  ProgramStateVars_entries,
  ProgramStateVars_isEditable,
  ProgramStateVars_modalData,
  ProgramStateVars_rewrite,
} from "../src/models/programStateVars";
import { PlannerProgram_generateFullText } from "../src/pages/planner/models/plannerProgram";
import { Weight_build } from "../src/models/weight";
import type { IPlannerProgramExercise } from "../src/pages/planner/models/types";
import type { IPlannerProgram } from "../src/types";

const settings = Settings_build();

const template = `tmpl / used: none / 3x8 100lb / progress: custom(increment: 5lb, rating+: 1) {~
  if (state.rating > 1) { weights += state.increment }
~}`;

function plannerOf(text: string): IPlannerProgram {
  return PlannerTestUtils_get(text).program.planner!;
}

function exerciseOf(planner: IPlannerProgram, name: string): IPlannerProgramExercise {
  const program = { ...PlannerTestUtils_get("# Week 1\n## Day 1\nSquat / 1x1").program, planner };
  const exercise = Program_getAllProgramExercises(Program_evaluate(program, settings)).find((e) => e.name === name);
  if (exercise == null) {
    throw new Error(`No exercise "${name}"`);
  }
  return exercise;
}

function save(planner: IPlannerProgram, name: string, args: string): IPlannerProgram {
  const exercise = exerciseOf(planner, name);
  const target = { programId: "id", exerciseKey: exercise.key, entries: ProgramStateVars_entries(exercise) };
  const result = ProgramStateVars_rewrite(planner, target, args, settings);
  if ("error" in result) {
    throw new Error(result.error.message);
  }
  return result.planner;
}

function linesOf(planner: IPlannerProgram, name: string): string[] {
  return PlannerProgram_generateFullText(planner.weeks)
    .split("\n")
    .filter((line) => line.startsWith(name));
}

describe("ProgramStateVars", () => {
  describe("isEditable", () => {
    it("accepts own and inherited custom progress with variables", () => {
      const planner = plannerOf(`# Week 1\n## Day 1\n${template}\nSquat / ...tmpl`);
      expect(ProgramStateVars_isEditable(exerciseOf(planner, "tmpl"))).to.equal(true);
      expect(ProgramStateVars_isEditable(exerciseOf(planner, "Squat"))).to.equal(true);
    });

    it("rejects everything else", () => {
      const planner = plannerOf(
        `# Week 1\n## Day 1\nSquat / 1x1 100lb / progress: lp(5lb)\nBench Press / 1x1 100lb / progress: custom() {~ weights += 5lb ~}\nDeadlift / 1x1 100lb`
      );
      expect(ProgramStateVars_isEditable(exerciseOf(planner, "Squat"))).to.equal(false);
      expect(ProgramStateVars_isEditable(exerciseOf(planner, "Bench Press"))).to.equal(false);
      expect(ProgramStateVars_isEditable(exerciseOf(planner, "Deadlift"))).to.equal(false);
      expect(ProgramStateVars_isEditable(undefined)).to.equal(false);
    });
  });

  describe("modalData", () => {
    it("lists nothing as declared on a plain reuse, and shows the inherited values as defaults", () => {
      const planner = plannerOf(`# Week 1\n## Day 1\n${template}\nSquat / ...tmpl`);
      const data = ProgramStateVars_modalData(exerciseOf(planner, "Squat"));
      expect(data.entries).to.eql([]);
      expect(data.sourceName).to.equal("tmpl");
      expect(data.defaults).to.eql({ increment: Weight_build(5, "lb"), rating: 1 });
      expect(data.progressScript).to.contain("state.increment");
    });

    it("lists only the overrides of a reused script", () => {
      const planner = plannerOf(
        `# Week 1\n## Day 1\n${template}\nSquat / ...tmpl / progress: custom(increment: 10lb) { ...tmpl }`
      );
      expect(ProgramStateVars_modalData(exerciseOf(planner, "Squat")).entries).to.eql([
        { name: "increment", value: "10lb", userPrompted: false },
      ]);
    });

    it("lists all variables of an own script, with the user-prompted flag", () => {
      const planner = plannerOf(`# Week 1\n## Day 1\n${template}`);
      const data = ProgramStateVars_modalData(exerciseOf(planner, "tmpl"));
      expect(data.entries).to.eql([
        { name: "increment", value: "5lb", userPrompted: false },
        { name: "rating", value: "1", userPrompted: true },
      ]);
      expect(data.sourceName).to.equal(undefined);
    });
  });

  describe("rewrite", () => {
    it("writes an override, and removes it again on reset", () => {
      const planner = plannerOf(`# Week 1\n## Day 1\n${template}\nSquat / ...tmpl`);
      const overridden = save(planner, "Squat", "increment: 10lb");
      expect(linesOf(overridden, "Squat")).to.eql(["Squat / ...tmpl / progress: custom(increment: 10lb) { ...tmpl }"]);
      expect(linesOf(save(overridden, "Squat", ""), "Squat")).to.eql(["Squat / ...tmpl"]);
    });

    it("keeps a change of only the user-prompted flag", () => {
      const planner = plannerOf(`# Week 1\n## Day 1\n${template}\nSquat / ...tmpl`);
      expect(linesOf(save(planner, "Squat", "rating: 1"), "Squat")).to.eql([
        "Squat / ...tmpl / progress: custom(rating: 1) { ...tmpl }",
      ]);
    });

    it("leaves the exercises that reuse an edited template inheriting from it", () => {
      const planner = plannerOf(`# Week 1\n## Day 1\n${template}\nSquat / ...tmpl\nBench Press / ...tmpl`);
      const result = save(planner, "tmpl", "increment: 10lb, rating+: 1");
      expect(linesOf(result, "tmpl")[0]).to.contain("custom(increment: 10lb, rating+: 1)");
      expect(linesOf(result, "Squat")).to.eql(["Squat / ...tmpl"]);
      expect(linesOf(result, "Bench Press")).to.eql(["Bench Press / ...tmpl"]);
    });

    it("keeps another exercise's own override when the template changes", () => {
      const planner = plannerOf(
        `# Week 1\n## Day 1\n${template}\nSquat / ...tmpl / progress: custom(increment: 2lb) { ...tmpl }`
      );
      expect(linesOf(save(planner, "tmpl", "increment: 10lb, rating+: 1"), "Squat")).to.eql([
        "Squat / ...tmpl / progress: custom(increment: 2lb) { ...tmpl }",
      ]);
    });

    it("changes every week of the exercise and nothing else", () => {
      const planner = plannerOf(
        `# Week 1\n## Day 1\n${template.replace("tmpl", "tmpl[1-2]")}\nSquat / ...tmpl\nBench Press / ...tmpl\n\n# Week 2\n## Day 1\nSquat / ...tmpl\nBench Press / ...tmpl`
      );
      const result = save(planner, "Squat", "increment: 10lb");
      const instances = Program_getAllProgramExercises(
        Program_evaluate(
          { ...PlannerTestUtils_get("# Week 1\n## Day 1\nSquat / 1x1").program, planner: result },
          settings
        )
      );
      const increments = (name: string): unknown[] =>
        instances
          .filter((e) => e.name === name)
          .map((e) => ProgramStateVars_entries(e).find((entry) => entry.name === "increment")?.value);
      expect(increments("Squat")).to.eql(["10lb", "10lb"]);
      expect(increments("Bench Press")).to.eql([undefined, undefined]);
    });

    it("returns the same planner when nothing changed", () => {
      const planner = plannerOf(`# Week 1\n## Day 1\n${template}\nSquat / ...tmpl`);
      expect(save(planner, "Squat", "")).to.equal(planner);
      expect(save(planner, "tmpl", "increment: 5lb, rating+: 1")).to.equal(planner);
    });

    it("reports an error for a program that doesn't evaluate", () => {
      const planner = plannerOf(`# Week 1\n## Day 1\n${template}\nSquat / ...tmpl`);
      const target = { programId: "id", exerciseKey: exerciseOf(planner, "tmpl").key, entries: [] };
      expect(ProgramStateVars_rewrite(planner, target, "increment: 5lb", settings)).to.have.property("error");
    });
  });
});
