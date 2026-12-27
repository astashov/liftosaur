import "mocha";
import { expect } from "chai";
import {
  AnalyticsLifecycle_canSetIdentity,
  AnalyticsLifecycle_canTrack,
  AnalyticsLifecycle_disable,
  AnalyticsLifecycle_initial,
  AnalyticsLifecycle_initialize,
  AnalyticsLifecycle_purchase,
  AnalyticsLifecycle_started,
  IAnalyticsLifecycle,
} from "../src/models/analyticsLifecycle";

function initial(): IAnalyticsLifecycle<string> {
  return AnalyticsLifecycle_initial<string>();
}

describe("AnalyticsLifecycle", () => {
  it("starts once, then tracks", () => {
    const init = AnalyticsLifecycle_initialize(initial());
    expect(init.start).to.equal(true);
    expect(AnalyticsLifecycle_canTrack(init.lifecycle)).to.equal(false);
    expect(AnalyticsLifecycle_canSetIdentity(init.lifecycle)).to.equal(true);
    expect(AnalyticsLifecycle_initialize(init.lifecycle).start).to.equal(false);
    const started = AnalyticsLifecycle_started(init.lifecycle);
    expect(started.startSdk).to.equal(true);
    expect(AnalyticsLifecycle_canTrack(started.lifecycle)).to.equal(true);
  });

  it("holds purchases until the SDK runs, then flushes them", () => {
    let lifecycle = initial();
    lifecycle = AnalyticsLifecycle_purchase(lifecycle, "renewal-1").lifecycle;
    const init = AnalyticsLifecycle_initialize(lifecycle);
    const held = AnalyticsLifecycle_purchase(init.lifecycle, "renewal-2");
    expect(held.send).to.equal(false);
    const started = AnalyticsLifecycle_started(held.lifecycle);
    expect(started.flush).to.deep.equal(["renewal-1", "renewal-2"]);
    expect(started.lifecycle.heldPurchases).to.deep.equal([]);
    expect(AnalyticsLifecycle_purchase(started.lifecycle, "new").send).to.equal(true);
  });

  it("drops held purchases when attribution is denied", () => {
    const lifecycle = AnalyticsLifecycle_purchase(initial(), "renewal").lifecycle;
    const disabled = AnalyticsLifecycle_disable(lifecycle);
    expect(disabled.stopSdk).to.equal(false);
    expect(disabled.lifecycle.heldPurchases).to.deep.equal([]);
    expect(AnalyticsLifecycle_purchase(disabled.lifecycle, "later").send).to.equal(false);
    expect(AnalyticsLifecycle_canSetIdentity(disabled.lifecycle)).to.equal(false);
  });

  it("ignores a late SDK start callback after a stop", () => {
    const init = AnalyticsLifecycle_initialize(initial());
    const disabled = AnalyticsLifecycle_disable(init.lifecycle);
    expect(disabled.stopSdk).to.equal(true);
    const late = AnalyticsLifecycle_started(disabled.lifecycle);
    expect(late.startSdk).to.equal(false);
    expect(AnalyticsLifecycle_canTrack(late.lifecycle)).to.equal(false);
  });

  it("stays stopped for the rest of the launch", () => {
    const stopped = AnalyticsLifecycle_disable(AnalyticsLifecycle_initialize(initial()).lifecycle).lifecycle;
    expect(AnalyticsLifecycle_initialize(stopped).start).to.equal(false);
    expect(AnalyticsLifecycle_disable(stopped).stopSdk).to.equal(false);
  });

  it("caps held purchases at 20", () => {
    let lifecycle = initial();
    for (let i = 0; i < 25; i++) {
      lifecycle = AnalyticsLifecycle_purchase(lifecycle, `p${i}`).lifecycle;
    }
    expect(lifecycle.heldPurchases.length).to.equal(20);
    expect(lifecycle.heldPurchases[0]).to.equal("p5");
  });
});
