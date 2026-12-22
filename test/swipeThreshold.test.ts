import "mocha";
import { expect } from "chai";
import { ISwipeThresholdResult, SwipeThreshold_crossed } from "../src/models/swipeThreshold";

const THRESHOLD = 60;

function drag(wasOpen: boolean, positions: number[]): { feedbacks: number; last: ISwipeThresholdResult } {
  let last: ISwipeThresholdResult = { latched: false, shouldFeedback: false };
  let feedbacks = 0;
  for (const x of positions) {
    last = SwipeThreshold_crossed(wasOpen, last.latched, x, THRESHOLD);
    feedbacks += last.shouldFeedback ? 1 : 0;
  }
  return { feedbacks, last };
}

describe("swipeThreshold", () => {
  it("gives feedback on the first crossing from closed", () => {
    expect(drag(false, [-10, -40, -61]).feedbacks).to.equal(1);
  });

  it("gives feedback once while the finger wobbles at the edge", () => {
    expect(drag(false, [-61, -58, -62, -55, -63]).feedbacks).to.equal(1);
  });

  it("never gives feedback for a row that starts open", () => {
    expect(drag(true, [-120, -80, -61, -30, -70]).feedbacks).to.equal(0);
  });

  it("clears the latch after moving back past the hysteresis", () => {
    expect(drag(false, [-61, -40, -61]).feedbacks).to.equal(2);
    expect(drag(false, [-61, -40]).last.latched).to.equal(false);
  });
});
