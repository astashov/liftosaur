import "mocha";
import { expect } from "chai";
import {
  RecapPlayback_initial,
  RecapPlayback_motion,
  RecapPlayback_musicPlaying,
  RecapPlayback_next,
  RecapPlayback_video,
  RecapPlayback_videoPages,
  RecapPlayback_videoPlaying,
} from "../../src/models/recap/recapPlayback";

describe("RecapPlayback", () => {
  it("plays the active card, rests the others and shows every card finished while sharing", () => {
    const state = RecapPlayback_next(RecapPlayback_initial(), { type: "page", index: 2 });
    expect(RecapPlayback_motion(state, 2)).to.equal("play");
    expect(RecapPlayback_motion(state, 1)).to.equal("rest");
    const sharing = RecapPlayback_next(state, { type: "share", sharing: true });
    expect(RecapPlayback_motion(sharing, 2)).to.equal("final");
    expect(RecapPlayback_motion(sharing, 3)).to.equal("final");
  });

  it("starts with music off, and the lifter turns it on and off", () => {
    const initial = RecapPlayback_initial();
    expect(RecapPlayback_musicPlaying(initial)).to.equal(false);
    const on = RecapPlayback_next(initial, { type: "toggleMusic" });
    expect(RecapPlayback_musicPlaying(on)).to.equal(true);
    expect(RecapPlayback_musicPlaying(RecapPlayback_next(on, { type: "toggleMusic" }))).to.equal(false);
  });

  it("stops music and video in background and while sharing", () => {
    const on = RecapPlayback_next(RecapPlayback_initial(), { type: "toggleMusic" });
    for (const event of [
      { type: "app", active: false },
      { type: "share", sharing: true },
    ] as const) {
      const state = RecapPlayback_next(on, event);
      expect(RecapPlayback_musicPlaying(state)).to.equal(false);
      expect(RecapPlayback_videoPlaying(state, 0)).to.equal(false);
    }
  });

  it("plays only the active card's video and mounts the next one", () => {
    const state = RecapPlayback_next(RecapPlayback_initial(), { type: "page", index: 3 });
    expect(RecapPlayback_videoPlaying(state, 3)).to.equal(true);
    expect(RecapPlayback_videoPlaying(state, 4)).to.equal(false);
    expect(RecapPlayback_videoPages(state, 10)).to.deep.equal([3, 4]);
    expect(RecapPlayback_videoPages(RecapPlayback_next(state, { type: "page", index: 9 }), 10)).to.deep.equal([9]);
  });

  it("hides videos while a share image renders, so the still dino is captured and the clip keeps its frame", () => {
    const state = RecapPlayback_next(RecapPlayback_initial(), { type: "page", index: 3 });
    expect([2, 3, 4].map((i) => RecapPlayback_video(state, i, 10))).to.deep.equal(["none", "playing", "paused"]);
    const sharing = RecapPlayback_next(state, { type: "share", sharing: true });
    expect([2, 3, 4].map((i) => RecapPlayback_video(sharing, i, 10))).to.deep.equal(["none", "hidden", "hidden"]);
  });

  it("keeps the shared card finished after the share, until the page changes", () => {
    const state = RecapPlayback_next(RecapPlayback_initial(), { type: "page", index: 3 });
    const shared = RecapPlayback_next(RecapPlayback_next(state, { type: "share", sharing: true }), {
      type: "share",
      sharing: false,
    });
    expect(RecapPlayback_motion(shared, 3)).to.equal("final");
    expect(RecapPlayback_video(shared, 3, 10)).to.equal("playing");
    expect(RecapPlayback_motion(RecapPlayback_next(shared, { type: "page", index: 3 }), 3)).to.equal("final");
    const away = RecapPlayback_next(shared, { type: "page", index: 4 });
    expect(RecapPlayback_motion(RecapPlayback_next(away, { type: "page", index: 3 }), 3)).to.equal("play");
  });
});
