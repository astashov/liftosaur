import "mocha";
import { expect } from "chai";
import { Haptics_shouldPlay } from "../src/utils/haptics";

describe("haptics", () => {
  it("plays on native", () => {
    expect(Haptics_shouldPlay("ios")).to.equal(true);
    expect(Haptics_shouldPlay("android")).to.equal(true);
  });

  it("stays silent on web", () => {
    expect(Haptics_shouldPlay("web")).to.equal(false);
  });
});
