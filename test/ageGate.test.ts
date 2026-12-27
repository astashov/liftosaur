import "mocha";
import { expect } from "chai";
import {
  AgeGate_attribution,
  AgeGate_logUserId,
  AgeGate_decide,
  AgeGate_isDecision,
  AgeGate_logAction,
  AgeGate_logDetail,
  AgeGate_parseNative,
  AgeGateRun_finish,
  AgeGateRun_initial,
  AgeGateRun_start,
  IAgeSignal,
} from "../src/models/ageGate";

function shared(lower: number | undefined, upper: number | undefined): IAgeSignal {
  return { kind: "shared", lower, upper, source: "selfDeclared" };
}

describe("AgeGate_decide", () => {
  it("maps Apple's ranges for gates at 13 and 16", () => {
    expect(AgeGate_decide(shared(undefined, 12), undefined)).to.equal("blocked");
    expect(AgeGate_decide(shared(13, 15), undefined)).to.equal("noAttribution");
    expect(AgeGate_decide(shared(16, undefined), undefined)).to.equal("allowed");
  });

  it("maps Google's default ranges", () => {
    expect(AgeGate_decide(shared(0, 12), undefined)).to.equal("blocked");
    expect(AgeGate_decide(shared(13, 15), undefined)).to.equal("noAttribution");
    expect(AgeGate_decide(shared(16, 17), undefined)).to.equal("allowed");
    expect(AgeGate_decide(shared(18, undefined), undefined)).to.equal("allowed");
  });

  it("does not block a range that crosses 13, but turns attribution off", () => {
    expect(AgeGate_decide(shared(12, 14), undefined)).to.equal("noAttribution");
  });

  it("turns attribution off for a range that crosses 16", () => {
    expect(AgeGate_decide(shared(13, 17), undefined)).to.equal("noAttribution");
    expect(AgeGate_decide(shared(15, undefined), undefined)).to.equal("noAttribution");
  });

  it("treats a shared range with no lower bound above 13 as possibly under 16", () => {
    expect(AgeGate_decide(shared(undefined, 17), undefined)).to.equal("noAttribution");
  });

  it("allows when no age law applies, even after a block", () => {
    expect(AgeGate_decide({ kind: "notApplicable" }, undefined)).to.equal("allowed");
    expect(AgeGate_decide({ kind: "notApplicable" }, "blocked")).to.equal("allowed");
  });

  it("keeps the previous decision when the signal carries no age", () => {
    const kinds: IAgeSignal[] = [
      { kind: "declined" },
      { kind: "verificationRequired" },
      { kind: "unavailable" },
      { kind: "error", code: "network" },
    ];
    for (const signal of kinds) {
      expect(AgeGate_decide(signal, undefined), signal.kind).to.equal("allowed");
      expect(AgeGate_decide(signal, "blocked"), signal.kind).to.equal("blocked");
      expect(AgeGate_decide(signal, "noAttribution"), signal.kind).to.equal("noAttribution");
    }
  });
});

describe("AgeGate_logAction", () => {
  it("logs a block from no decision and from allowed", () => {
    expect(AgeGate_logAction(undefined, "blocked")).to.equal("ls-age-blocked");
    expect(AgeGate_logAction("allowed", "blocked")).to.equal("ls-age-blocked");
    expect(AgeGate_logAction("noAttribution", "blocked")).to.equal("ls-age-blocked");
  });

  it("logs an unblock", () => {
    expect(AgeGate_logAction("blocked", "allowed")).to.equal("ls-age-unblocked");
    expect(AgeGate_logAction("blocked", "noAttribution")).to.equal("ls-age-unblocked");
  });

  it("logs nothing when the block state does not change", () => {
    expect(AgeGate_logAction("blocked", "blocked")).to.equal(undefined);
    expect(AgeGate_logAction(undefined, "allowed")).to.equal(undefined);
    expect(AgeGate_logAction("allowed", "noAttribution")).to.equal(undefined);
  });
});

describe("AgeGate_logDetail", () => {
  it("names the platform and source, never the range", () => {
    expect(AgeGate_logDetail("ios", shared(undefined, 12))).to.equal("ios-selfDeclared");
    expect(AgeGate_logDetail("android", { kind: "shared", lower: 0, upper: 12 })).to.equal("android-unknown");
    expect(AgeGate_logDetail("android", { kind: "error", code: "x" })).to.equal("android-error");
  });
});

describe("AgeGate_parseNative", () => {
  it("parses each known kind", () => {
    expect(AgeGate_parseNative({ kind: "shared", lower: 13, upper: 15, source: "TIER_A" })).to.deep.equal({
      kind: "shared",
      lower: 13,
      upper: 15,
      source: "TIER_A",
    });
    expect(AgeGate_parseNative({ kind: "shared", upper: 12 })).to.deep.equal({
      kind: "shared",
      lower: undefined,
      upper: 12,
      source: undefined,
    });
    expect(AgeGate_parseNative({ kind: "notApplicable" })).to.deep.equal({ kind: "notApplicable" });
    expect(AgeGate_parseNative({ kind: "declined" })).to.deep.equal({ kind: "declined" });
    expect(AgeGate_parseNative({ kind: "verificationRequired" })).to.deep.equal({ kind: "verificationRequired" });
    expect(AgeGate_parseNative({ kind: "unavailable" })).to.deep.equal({ kind: "unavailable" });
    expect(AgeGate_parseNative({ kind: "error", code: "network" })).to.deep.equal({ kind: "error", code: "network" });
  });

  it("rejects unknown kinds and non-objects", () => {
    const bad = { kind: "error", code: "bad_native_result" };
    expect(AgeGate_parseNative({ kind: "weird" })).to.deep.equal(bad);
    expect(AgeGate_parseNative(null)).to.deep.equal(bad);
    expect(AgeGate_parseNative("shared")).to.deep.equal(bad);
  });

  it("rejects bounds outside 0 to 18, fractions, reversed and missing ranges", () => {
    const bad = { kind: "error", code: "bad_native_result" };
    expect(AgeGate_parseNative({ kind: "shared", lower: 13, upper: 99 })).to.deep.equal(bad);
    expect(AgeGate_parseNative({ kind: "shared", lower: -1, upper: 12 })).to.deep.equal(bad);
    expect(AgeGate_parseNative({ kind: "shared", lower: 12.5, upper: 15 })).to.deep.equal(bad);
    expect(AgeGate_parseNative({ kind: "shared", lower: 16, upper: 13 })).to.deep.equal(bad);
    expect(AgeGate_parseNative({ kind: "shared" })).to.deep.equal(bad);
  });
});

describe("AgeGate_isDecision", () => {
  it("accepts only the three decisions", () => {
    expect(AgeGate_isDecision("blocked")).to.equal(true);
    expect(AgeGate_isDecision("adult")).to.equal(false);
    expect(AgeGate_isDecision(undefined)).to.equal(false);
  });
});

describe("AgeGateRun", () => {
  it("keeps attribution pending until the first check of the launch finishes", () => {
    const run = AgeGateRun_initial("allowed");
    expect(AgeGate_attribution(run)).to.equal("pending");
    const started = AgeGateRun_start(run);
    expect(AgeGate_attribution(started)).to.equal("pending");
    const { run: finished } = AgeGateRun_finish(started, started.requestId, "ios", { kind: "notApplicable" });
    expect(AgeGate_attribution(finished)).to.equal("allowed");
  });

  it("denies attribution once a check finishes with anything but allowed", () => {
    const run = AgeGateRun_start(AgeGateRun_initial(undefined));
    const { run: finished } = AgeGateRun_finish(run, run.requestId, "ios", shared(13, 15));
    expect(AgeGate_attribution(finished)).to.equal("denied");
  });

  it("drops a stale result and keeps the newer check pending", () => {
    const first = AgeGateRun_start(AgeGateRun_initial(undefined));
    const second = AgeGateRun_start(first);
    expect(second.pending).to.equal(true);
    const stale = AgeGateRun_finish(second, first.requestId, "ios", shared(undefined, 12));
    expect(stale.run).to.equal(second);
    expect(stale.run.pending).to.equal(true);
    expect(stale.persist).to.equal(undefined);
    expect(stale.log).to.equal(undefined);
    const fresh = AgeGateRun_finish(second, second.requestId, "ios", { kind: "notApplicable" });
    expect(fresh.run.pending).to.equal(false);
  });

  it("logs under the signed-in account, else the fallback id", () => {
    expect(AgeGate_logUserId("acc1", "device1")).to.equal("acc1");
    expect(AgeGate_logUserId(undefined, "device1")).to.equal("device1");
  });

  it("persists every fresh result and logs a block with its source", () => {
    const run = AgeGateRun_start(AgeGateRun_initial("allowed"));
    const result = AgeGateRun_finish(run, run.requestId, "android", {
      kind: "shared",
      lower: 0,
      upper: 12,
      source: "TIER_B",
    });
    expect(result.run.decision).to.equal("blocked");
    expect(result.run.checkedThisLaunch).to.equal(true);
    expect(result.persist).to.equal("blocked");
    expect(result.log).to.deep.equal({ action: "ls-age-blocked", detail: "android-TIER_B" });
  });

  it("persists a kept decision after a failed check without logging", () => {
    const run = AgeGateRun_start(AgeGateRun_initial("blocked"));
    const result = AgeGateRun_finish(run, run.requestId, "ios", { kind: "error", code: "network" });
    expect(result.run.decision).to.equal("blocked");
    expect(result.persist).to.equal("blocked");
    expect(result.log).to.equal(undefined);
  });
});
