import "mocha";
import { expect } from "chai";
import { RecapFrame_bottomLift, RecapFrame_size } from "../../src/models/recap/recapFrame";

describe("RecapFrame", () => {
  const window = { width: 393, height: 788 };
  const safeArea = { width: 393, height: 873 };

  it("covers the system bars on native, where the window size can leave them out", () => {
    expect(RecapFrame_size(false, window, safeArea)).to.eql(safeArea);
  });

  it("uses the window on web", () => {
    expect(RecapFrame_size(true, window, safeArea)).to.eql(window);
  });

  it("lifts bottom content only by what exceeds the iPhone home indicator", () => {
    expect(RecapFrame_bottomLift(0)).to.equal(0);
    expect(RecapFrame_bottomLift(34)).to.equal(0);
    expect(RecapFrame_bottomLift(48)).to.equal(14);
  });
});
