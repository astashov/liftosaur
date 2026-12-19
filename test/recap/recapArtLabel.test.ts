import "mocha";
import { expect } from "chai";
import { IRecapArtLabel, RecapArtLabel_rect } from "../../src/models/recap/recapArtLabel";

const label: IRecapArtLabel = { text: "GZCLP", box: [0.25, 0.5, 0.75, 0.6], size: 0.04, aspect: 2 / 3 };

describe("RecapArtLabel", () => {
  it("places the label on an image fitted to a wide box, centered across", () => {
    const rect = RecapArtLabel_rect({ width: 400, height: 300 }, label);
    expect(rect.left).to.be.closeTo(100 + 50, 1e-9);
    expect(rect.top).to.be.closeTo(150, 1e-9);
    expect(rect.width).to.be.closeTo(100, 1e-9);
    expect(rect.height).to.be.closeTo(30, 1e-9);
    expect(rect.fontSize).to.be.closeTo(8, 1e-9);
  });

  it("places the label on an image fitted to a tall box, centered down", () => {
    const rect = RecapArtLabel_rect({ width: 200, height: 600 }, label);
    expect(rect.left).to.be.closeTo(50, 1e-9);
    expect(rect.top).to.be.closeTo(150 + 150, 1e-9);
    expect(rect.fontSize).to.be.closeTo(8, 1e-9);
  });
});
