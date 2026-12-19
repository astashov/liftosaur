import "mocha";
import { expect } from "chai";
import { RecapArtFit_box, RecapArtFit_rect } from "../../src/models/recap/recapArtFit";
import { RecapAssets_paths } from "../../src/models/recap/recapAssets";

describe("RecapArtFit", () => {
  it("scales the image so the drawn part fills the area, centered", () => {
    const box = { width: 600, height: 900, content: [100, 300, 400, 400] as [number, number, number, number] };
    const rect = RecapArtFit_rect({ width: 432, height: 864 }, box);
    const scale = 432 / (400 * 1.08);
    expect(rect.width).to.be.closeTo(600 * scale, 1e-9);
    expect(rect.left + 100 * scale + 200 * scale).to.be.closeTo(216, 1e-9);
    expect(rect.top + 300 * scale + 200 * scale).to.be.closeTo(432, 1e-9);
  });

  it("has a measured box for every art file", () => {
    const names = RecapAssets_paths()
      .filter((p) => p.endsWith(".webp"))
      .map((p) => p.replace("/images/recap/hd/", "").replace(".webp", ""));
    expect(names.length).to.be.greaterThan(30);
    for (const name of names) {
      expect(RecapArtFit_box(name).content, name).to.not.deep.equal([0, 0, 600, 900]);
    }
  });
});
