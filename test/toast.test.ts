import "mocha";
import { expect } from "chai";
import type { IState } from "../src/models/state";
import { Toast_clearIfCurrent, Toast_shouldDismiss, Toast_show } from "../src/models/toast";

function apply(state: Pick<IState, "toast">, recording: ReturnType<typeof Toast_show>): Pick<IState, "toast"> {
  return recording.fn(state as IState);
}

describe("toast", () => {
  it("gives the same message a new id each time", () => {
    const first = apply({}, Toast_show("Couldn't save your reaction")).toast;
    const second = apply({}, Toast_show("Couldn't save your reaction")).toast;
    expect(first?.message).to.equal(second?.message);
    expect(first?.id).to.not.equal(second?.id);
  });

  it("clears the toast whose id matches", () => {
    const shown = apply({}, Toast_show("Hi"));
    const cleared = apply(shown, Toast_clearIfCurrent(shown.toast!.id));
    expect(cleared.toast).to.equal(undefined);
  });

  it("keeps a newer toast when an old dismiss finishes", () => {
    const old = apply({}, Toast_show("Old"));
    const newer = apply(old, Toast_show("New"));
    const afterStaleClear = apply(newer, Toast_clearIfCurrent(old.toast!.id));
    expect(afterStaleClear.toast?.message).to.equal("New");
  });

  it("dismisses past the distance or velocity cutoff", () => {
    expect(Toast_shouldDismiss(10, 100)).to.equal(false);
    expect(Toast_shouldDismiss(41, 0)).to.equal(true);
    expect(Toast_shouldDismiss(5, 600)).to.equal(true);
    expect(Toast_shouldDismiss(-80, -900)).to.equal(false);
  });
});
