export type IAgeGateDecision = "allowed" | "noAttribution" | "blocked";

export type IAgeSignal =
  | { kind: "shared"; lower?: number; upper?: number; source?: string }
  | { kind: "notApplicable" }
  | { kind: "declined" }
  | { kind: "verificationRequired" }
  | { kind: "unavailable" }
  | { kind: "error"; code: string };

export type IAgeGateLogAction = "ls-age-blocked" | "ls-age-unblocked";

export type IAgeGatePlatform = "ios" | "android";

export type IAgeGateAttribution = "pending" | "allowed" | "denied";

export interface IAgeGateRun {
  decision: IAgeGateDecision | undefined;
  checkedThisLaunch: boolean;
  requestId: number;
  pending: boolean;
}

export interface IAgeGateRunResult {
  run: IAgeGateRun;
  log?: { action: IAgeGateLogAction; detail?: string };
  persist?: IAgeGateDecision;
}

const MIN_AGE = 13;
const ATTRIBUTION_MIN_AGE = 16;
const MAX_BOUND = 18;

const decisions: readonly IAgeGateDecision[] = ["allowed", "noAttribution", "blocked"];

export function AgeGate_isDecision(value: unknown): value is IAgeGateDecision {
  return typeof value === "string" && (decisions as readonly string[]).includes(value);
}

export function AgeGate_decide(signal: IAgeSignal, previous: IAgeGateDecision | undefined): IAgeGateDecision {
  switch (signal.kind) {
    case "shared": {
      if (signal.upper != null && signal.upper < MIN_AGE) {
        return "blocked";
      }
      if (signal.lower == null || signal.lower < ATTRIBUTION_MIN_AGE) {
        return "noAttribution";
      }
      return "allowed";
    }
    case "notApplicable":
      return "allowed";
    case "declined":
    case "verificationRequired":
    case "unavailable":
    case "error":
      return previous ?? "allowed";
  }
}

export function AgeGate_logAction(
  previous: IAgeGateDecision | undefined,
  next: IAgeGateDecision
): IAgeGateLogAction | undefined {
  if (previous !== "blocked" && next === "blocked") {
    return "ls-age-blocked";
  }
  if (previous === "blocked" && next !== "blocked") {
    return "ls-age-unblocked";
  }
  return undefined;
}

export function AgeGate_logDetail(platform: IAgeGatePlatform, signal: IAgeSignal): string | undefined {
  if (signal.kind !== "shared") {
    return `${platform}-${signal.kind}`;
  }
  return `${platform}-${signal.source ?? "unknown"}`;
}

function parseBound(value: unknown): number | undefined | false {
  if (value == null) {
    return undefined;
  }
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > MAX_BOUND) {
    return false;
  }
  return value;
}

function badResult(): IAgeSignal {
  return { kind: "error", code: "bad_native_result" };
}

export function AgeGate_parseNative(raw: unknown): IAgeSignal {
  if (raw == null || typeof raw !== "object") {
    return badResult();
  }
  const obj = raw as Record<string, unknown>;
  switch (obj.kind) {
    case "shared": {
      const lower = parseBound(obj.lower);
      const upper = parseBound(obj.upper);
      if (lower === false || upper === false) {
        return badResult();
      }
      if (lower == null && upper == null) {
        return badResult();
      }
      if (lower != null && upper != null && lower > upper) {
        return badResult();
      }
      const source = typeof obj.source === "string" && obj.source.length > 0 ? obj.source : undefined;
      return { kind: "shared", lower, upper, source };
    }
    case "notApplicable":
    case "declined":
    case "verificationRequired":
    case "unavailable":
      return { kind: obj.kind };
    case "error":
      return { kind: "error", code: typeof obj.code === "string" ? obj.code : "unknown" };
    default:
      return badResult();
  }
}

export function AgeGate_attribution(run: IAgeGateRun): IAgeGateAttribution {
  if (!run.checkedThisLaunch) {
    return "pending";
  }
  return run.decision === "allowed" ? "allowed" : "denied";
}

export function AgeGate_logUserId(accountId: string | undefined, fallbackId: string): string {
  return accountId ?? fallbackId;
}

export function AgeGateRun_initial(cached: IAgeGateDecision | undefined): IAgeGateRun {
  return { decision: cached, checkedThisLaunch: false, requestId: 0, pending: false };
}

export function AgeGateRun_start(run: IAgeGateRun): IAgeGateRun {
  return { ...run, requestId: run.requestId + 1, pending: true };
}

export function AgeGateRun_finish(
  run: IAgeGateRun,
  requestId: number,
  platform: IAgeGatePlatform,
  signal: IAgeSignal
): IAgeGateRunResult {
  if (requestId !== run.requestId) {
    return { run };
  }
  const next = AgeGate_decide(signal, run.decision);
  const action = AgeGate_logAction(run.decision, next);
  return {
    run: { ...run, decision: next, checkedThisLaunch: true, pending: false },
    log: action ? { action, detail: AgeGate_logDetail(platform, signal) } : undefined,
    persist: next,
  };
}
