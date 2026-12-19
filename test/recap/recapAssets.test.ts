import { expect } from "chai";
import "mocha";
import {
  RecapAssets_action,
  RecapAssets_fileName,
  RecapAssets_missing,
  RecapAssets_paths,
  RecapAssets_uri,
} from "../../src/models/recap/recapAssets";
import { RecapDefinition_2026 } from "../../src/models/recap/recapDefinition";

const def = {
  ...RecapDefinition_2026,
  showFrom: new Date(2026, 11, 20).getTime(),
  showUntil: new Date(2027, 0, 16).getTime(),
};

describe("recapAssets", () => {
  it("downloads only for a qualifying lifter inside the window, and deletes after it", () => {
    const inside = new Date(2026, 11, 24).getTime();
    expect(RecapAssets_action(inside, def, true)).to.equal("download");
    expect(RecapAssets_action(inside, def, false)).to.equal("none");
    expect(RecapAssets_action(new Date(2026, 11, 10).getTime(), def, true)).to.equal("none");
    expect(RecapAssets_action(def.showUntil, def, true)).to.equal("delete");
    expect(RecapAssets_action(def.showUntil, def, false)).to.equal("delete");
  });

  it("gives every asset a distinct flat file name", () => {
    const names = RecapAssets_paths().map(RecapAssets_fileName);
    expect(names).to.include("video_squat-gray.mp4");
    expect(names).to.include("music.m4a");
    expect(new Set(names).size).to.equal(names.length);
    expect(names.every((n) => !n.includes("/"))).to.equal(true);
  });

  it("lists only the files not on disk yet", () => {
    const all = RecapAssets_paths();
    const present = new Set(all.slice(1).map(RecapAssets_fileName));
    expect(RecapAssets_missing(present)).to.deep.equal([all[0]]);
  });

  it("uses the local copy once it is on disk, the web host before that", () => {
    const remote = (p: string): string => `https://www.liftosaur.com${p}`;
    const present = new Set(["flex.webp"]);
    expect(RecapAssets_uri("/images/recap/flex.webp", present, "/cache/recap2026", remote)).to.equal(
      "file:///cache/recap2026/flex.webp"
    );
    expect(RecapAssets_uri("/images/recap/cake.webp", present, "/cache/recap2026", remote)).to.equal(
      "https://www.liftosaur.com/images/recap/cake.webp"
    );
    expect(RecapAssets_uri("/images/recap/flex.webp", present, undefined, remote)).to.equal(
      "https://www.liftosaur.com/images/recap/flex.webp"
    );
  });
});
