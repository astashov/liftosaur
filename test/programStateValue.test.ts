import "mocha";
import { expect } from "chai";
import {
  ProgramStateValue_display,
  ProgramStateValue_eq,
  ProgramStateValue_print,
  ProgramStateValue_type,
} from "../src/models/programStateValue";
import { Weight_build } from "../src/models/weight";

describe("ProgramStateValue", () => {
  it("compares grades by scale and text, not as weights", () => {
    expect(ProgramStateValue_eq({ scale: "hueco", text: "V5" }, { scale: "hueco", text: "V5" })).to.equal(true);
    expect(ProgramStateValue_eq({ scale: "hueco", text: "V5" }, { scale: "hueco", text: "V6" })).to.equal(false);
    expect(ProgramStateValue_eq({ scale: "hueco", text: "V5" }, 5)).to.equal(false);
  });

  it("compares numbers and weights as before", () => {
    expect(ProgramStateValue_eq(5, 5)).to.equal(true);
    expect(ProgramStateValue_eq(Weight_build(100, "lb"), Weight_build(101, "lb"))).to.equal(false);
  });

  it("prints a grade as its text, and a weight as before", () => {
    expect(ProgramStateValue_print({ scale: "yds", text: "YDS5.10a+" })).to.equal("YDS5.10a+");
    expect(ProgramStateValue_print(Weight_build(100, "lb"))).to.equal("100lb");
  });

  it("shows a grade as its text in a diff, and a weight converted to the units", () => {
    expect(ProgramStateValue_display({ scale: "hueco", text: "V4" }, "kg")).to.equal("V4");
    expect(ProgramStateValue_display(Weight_build(100, "lb"), "lb")).to.equal("100 lb");
  });

  it("types a grade apart from a number and a weight", () => {
    expect(ProgramStateValue_type({ scale: "hueco", text: "V4" })).to.equal("climbingGrade");
    expect(ProgramStateValue_type(5)).to.equal("number");
    expect(ProgramStateValue_type(Weight_build(5, "lb"))).to.equal("weight");
  });
});
