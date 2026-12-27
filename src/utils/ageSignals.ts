import { IAgeGatePlatform, IAgeSignal } from "../models/ageGate";

export const AgeSignals_platform: IAgeGatePlatform = "ios";

export async function AgeSignals_check(): Promise<IAgeSignal> {
  return { kind: "notApplicable" };
}
