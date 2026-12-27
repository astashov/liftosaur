import "mocha";
import { expect } from "chai";
import {
  ExercisePickerTracking_action,
  ExercisePickerTracking_toggleExtra,
  ExercisePickerTracking_valueExtra,
} from "../src/components/exercisePicker/exercisePickerTracking";
import { IExercisePickerState } from "../src/types";

describe("ExercisePickerTracking", () => {
  it("reports a swap when the picker opened with an exercise", () => {
    expect(ExercisePickerTracking_action({ exerciseType: { id: "squat", equipment: "barbell" } })).to.equal("swap");
  });

  it("reports an add when there is no exercise to replace", () => {
    expect(ExercisePickerTracking_action({})).to.equal("add");
  });

  it("keeps reporting an add after a template name is typed", () => {
    const state: IExercisePickerState = {
      mode: "program",
      screenStack: ["exercisePicker", "filter"],
      sort: "name_asc",
      filters: {},
      selectedExercises: [],
      templateName: "main",
    };
    expect(ExercisePickerTracking_valueExtra(state, "name_asc").action).to.equal("add");
  });

  it("sends the value with the picker mode and action", () => {
    expect(ExercisePickerTracking_valueExtra({ mode: "workout" }, "name_asc")).to.deep.equal({
      value: "name_asc",
      mode: "workout",
      action: "add",
    });
  });

  it("sends selected as the state after the tap", () => {
    expect(ExercisePickerTracking_toggleExtra({ mode: "program" }, "push", false).selected).to.equal(1);
    expect(ExercisePickerTracking_toggleExtra({ mode: "program" }, "push", true).selected).to.equal(0);
  });
});
