import "mocha";
import { expect } from "chai";
import { emptyProgramId, Program_create, Program_getCurrentOrEmpty } from "../src/models/program";

describe("Program_getCurrentOrEmpty", () => {
  const program = { ...Program_create("Mine"), id: "mine" };

  it("returns the current program when it exists", () => {
    expect(Program_getCurrentOrEmpty([program], "mine").id).to.equal("mine");
  });

  it("returns the empty program when the current one was deleted on another device", () => {
    expect(Program_getCurrentOrEmpty([program], "deleted").id).to.equal(emptyProgramId);
  });

  it("returns the empty program when there is no current program id", () => {
    expect(Program_getCurrentOrEmpty([program], undefined).id).to.equal(emptyProgramId);
  });

  it("returns the empty program for the empty program id", () => {
    expect(Program_getCurrentOrEmpty([], emptyProgramId).id).to.equal(emptyProgramId);
  });
});
