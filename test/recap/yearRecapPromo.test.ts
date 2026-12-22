import "mocha";
import { expect } from "chai";
import { fxRecord } from "../liftographFixtures";
import {
  YearRecapPromo_bannerHelpKey,
  YearRecapPromo_dismiss,
  YearRecapPromo_qualifies,
  YearRecapPromo_showBanner,
  YearRecapPromo_showSettingsRow,
} from "../../src/models/recap/yearRecapPromo";
import { RecapDefinition_2026 } from "../../src/models/recap/recapDefinition";

const def = {
  ...RecapDefinition_2026,
  showFrom: new Date(2026, 11, 20).getTime(),
  showUntil: new Date(2027, 0, 16).getTime(),
};

function workouts(count: number, durationMin: number = 60, year: number = 2026): ReturnType<typeof fxRecord>[] {
  return Array.from({ length: count }, (_, i) => fxRecord(new Date(year, 2, 1 + i, 10), [], { durationMin }));
}

describe("YearRecapPromo", () => {
  it("qualifies with 10 workouts of 5+ minutes in the year", () => {
    expect(YearRecapPromo_qualifies(workouts(10), def)).to.equal(true);
    expect(YearRecapPromo_qualifies(workouts(9), def)).to.equal(false);
    expect(YearRecapPromo_qualifies(workouts(10, 3), def)).to.equal(false);
    expect(YearRecapPromo_qualifies(workouts(10, 0), def)).to.equal(true);
    expect(YearRecapPromo_qualifies(workouts(10, 60, 2025), def)).to.equal(false);
  });

  it("shows from December 20 until the end of January 15", () => {
    expect(YearRecapPromo_showSettingsRow(new Date(2026, 11, 19, 23).getTime(), true, def)).to.equal(false);
    expect(YearRecapPromo_showSettingsRow(new Date(2026, 11, 20).getTime(), true, def)).to.equal(true);
    expect(YearRecapPromo_showSettingsRow(new Date(2027, 0, 15, 23).getTime(), true, def)).to.equal(true);
    expect(YearRecapPromo_showSettingsRow(new Date(2027, 0, 16).getTime(), true, def)).to.equal(false);
    expect(YearRecapPromo_showSettingsRow(new Date(2026, 11, 24).getTime(), false, def)).to.equal(false);
  });

  it("hides the banner after its X, but keeps the Settings row", () => {
    const now = new Date(2026, 11, 24).getTime();
    const helps = [YearRecapPromo_bannerHelpKey(def)];
    expect(YearRecapPromo_bannerHelpKey(def)).to.equal("recap26-banner");
    expect(YearRecapPromo_showBanner(now, true, [], def)).to.equal(true);
    expect(YearRecapPromo_showBanner(now, true, helps, def)).to.equal(false);
    expect(YearRecapPromo_showSettingsRow(now, true, def)).to.equal(true);
  });

  it("adds the banner key once on dismiss", () => {
    const once = YearRecapPromo_dismiss(["other"], def);
    expect(once).to.deep.equal(["other", "recap26-banner"]);
    expect(YearRecapPromo_dismiss(once, def)).to.equal(once);
  });
});
