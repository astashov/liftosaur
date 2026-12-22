import "mocha";
import { expect } from "chai";
import { Elevation_shadow } from "../src/utils/elevation";

describe("elevation", () => {
  it("points the shadow by direction", () => {
    expect(Elevation_shadow(2, "down", false)[0].offsetY).to.be.greaterThan(0);
    expect(Elevation_shadow(2, "up", false)[0].offsetY).to.be.lessThan(0);
    expect(Elevation_shadow(2, "around", false)[0].offsetY).to.equal(0);
  });

  it("uses a white shadow in dark mode", () => {
    expect(Elevation_shadow(1, "down", true)[0].color).to.match(/^rgba\(255,255,255,/);
    expect(Elevation_shadow(1, "down", false)[0].color).to.match(/^rgba\(0,0,0,/);
  });

  it("blurs more at higher levels", () => {
    const blur = (level: 1 | 2 | 3): number => Number(Elevation_shadow(level, "around", false)[0].blurRadius);
    expect(blur(1)).to.be.lessThan(blur(2));
    expect(blur(2)).to.be.lessThan(blur(3));
  });
});
