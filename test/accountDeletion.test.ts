import "mocha";
import { expect } from "chai";
import {
  AccountDeletion_canRecheckAge,
  AccountDeletion_confirmed,
  AccountDeletion_deviceFinished,
  AccountDeletion_isBusy,
  AccountDeletion_remoteFinished,
  AccountDeletion_request,
  AccountDeletion_showsAccount,
} from "../src/models/accountDeletion";

describe("AccountDeletion", () => {
  it("runs confirm, remote delete, device clear, done", () => {
    const requested = AccountDeletion_request("idle");
    expect(requested).to.deep.equal({ phase: "confirming", effect: "confirm" });
    const confirmed = AccountDeletion_confirmed(requested.phase, true);
    expect(confirmed).to.deep.equal({ phase: "deletingRemote", effect: "deleteRemote" });
    const remote = AccountDeletion_remoteFinished(confirmed.phase, true);
    expect(remote).to.deep.equal({ phase: "clearingDevice", effect: "clearDevice" });
    const device = AccountDeletion_deviceFinished(remote.phase, true);
    expect(device).to.deep.equal({ phase: "done" });
    expect(AccountDeletion_showsAccount(device.phase)).to.equal(false);
  });

  it("returns to idle when the user cancels", () => {
    expect(AccountDeletion_confirmed("confirming", false)).to.deep.equal({ phase: "idle" });
  });

  it("lets the user retry the whole flow after a remote failure", () => {
    const failed = AccountDeletion_remoteFinished("deletingRemote", false);
    expect(failed).to.deep.equal({ phase: "remoteFailed" });
    expect(AccountDeletion_request(failed.phase)).to.deep.equal({ phase: "confirming", effect: "confirm" });
  });

  it("retries only the device clear after a partial cleanup failure", () => {
    const failed = AccountDeletion_deviceFinished("clearingDevice", false);
    expect(failed).to.deep.equal({ phase: "deviceFailed" });
    expect(AccountDeletion_request(failed.phase)).to.deep.equal({ phase: "clearingDevice", effect: "clearDevice" });
    expect(AccountDeletion_showsAccount(failed.phase)).to.equal(true);
  });

  it("ignores repeated presses while busy", () => {
    for (const phase of ["confirming", "deletingRemote", "clearingDevice"] as const) {
      expect(AccountDeletion_isBusy(phase)).to.equal(true);
      expect(AccountDeletion_request(phase)).to.deep.equal({ phase });
    }
  });

  it("blocks the age recheck while busy and while device data is half cleared", () => {
    expect(AccountDeletion_canRecheckAge("deletingRemote")).to.equal(false);
    expect(AccountDeletion_canRecheckAge("deviceFailed")).to.equal(false);
    expect(AccountDeletion_canRecheckAge("idle")).to.equal(true);
    expect(AccountDeletion_canRecheckAge("done")).to.equal(true);
  });

  it("ignores results that arrive in the wrong phase", () => {
    expect(AccountDeletion_remoteFinished("idle", true)).to.deep.equal({ phase: "idle" });
    expect(AccountDeletion_deviceFinished("done", true)).to.deep.equal({ phase: "done" });
    expect(AccountDeletion_confirmed("idle", true)).to.deep.equal({ phase: "idle" });
  });
});
