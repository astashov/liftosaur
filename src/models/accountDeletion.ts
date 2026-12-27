export type IAccountDeletionPhase =
  | "idle"
  | "confirming"
  | "deletingRemote"
  | "remoteFailed"
  | "clearingDevice"
  | "deviceFailed"
  | "done";

export type IAccountDeletionEffect = "confirm" | "deleteRemote" | "clearDevice";

export interface IAccountDeletionStep {
  phase: IAccountDeletionPhase;
  effect?: IAccountDeletionEffect;
}

export function AccountDeletion_request(phase: IAccountDeletionPhase): IAccountDeletionStep {
  switch (phase) {
    case "idle":
    case "remoteFailed":
      return { phase: "confirming", effect: "confirm" };
    case "deviceFailed":
      return { phase: "clearingDevice", effect: "clearDevice" };
    default:
      return { phase };
  }
}

export function AccountDeletion_confirmed(phase: IAccountDeletionPhase, confirmed: boolean): IAccountDeletionStep {
  if (phase !== "confirming") {
    return { phase };
  }
  return confirmed ? { phase: "deletingRemote", effect: "deleteRemote" } : { phase: "idle" };
}

export function AccountDeletion_remoteFinished(phase: IAccountDeletionPhase, deleted: boolean): IAccountDeletionStep {
  if (phase !== "deletingRemote") {
    return { phase };
  }
  return deleted ? { phase: "clearingDevice", effect: "clearDevice" } : { phase: "remoteFailed" };
}

export function AccountDeletion_deviceFinished(phase: IAccountDeletionPhase, cleared: boolean): IAccountDeletionStep {
  if (phase !== "clearingDevice") {
    return { phase };
  }
  return { phase: cleared ? "done" : "deviceFailed" };
}

export function AccountDeletion_isBusy(phase: IAccountDeletionPhase): boolean {
  return phase === "confirming" || phase === "deletingRemote" || phase === "clearingDevice";
}

export function AccountDeletion_canRecheckAge(phase: IAccountDeletionPhase): boolean {
  return !AccountDeletion_isBusy(phase) && phase !== "deviceFailed";
}

export function AccountDeletion_showsAccount(phase: IAccountDeletionPhase): boolean {
  return phase !== "done";
}
