import "mocha";
import { expect } from "chai";
import { DragFeedback_isNewSlot, DragFeedback_targetKey } from "../src/utils/dragFeedback";

describe("dragFeedback", () => {
  it("gives equal keys to equal targets, numbers and objects alike", () => {
    expect(DragFeedback_targetKey(2)).to.equal(DragFeedback_targetKey(2));
    expect(DragFeedback_targetKey({ toRow: 1, gap: 0 })).to.equal(DragFeedback_targetKey({ toRow: 1, gap: 0 }));
    expect(DragFeedback_targetKey({ toRow: 1, gap: 0 })).to.not.equal(DragFeedback_targetKey({ toRow: 1, gap: 1 }));
  });

  it("has no key without a target", () => {
    expect(DragFeedback_targetKey(undefined)).to.equal(undefined);
  });

  it("is a new slot when the target moves somewhere else", () => {
    expect(DragFeedback_isNewSlot("1", "2")).to.equal(true);
    expect(DragFeedback_isNewSlot(undefined, "2")).to.equal(true);
  });

  it("is not a new slot when the target stays or goes away", () => {
    expect(DragFeedback_isNewSlot("2", "2")).to.equal(false);
    expect(DragFeedback_isNewSlot("2", undefined)).to.equal(false);
  });
});
