import { Platform } from "react-native";
import NativeLiftosaurAgeSignals from "../specs/NativeLiftosaurAgeSignals";
import { AgeGate_parseNative, IAgeGatePlatform, IAgeSignal } from "../models/ageGate";

export const AgeSignals_platform: IAgeGatePlatform = Platform.OS === "ios" ? "ios" : "android";

export async function AgeSignals_check(): Promise<IAgeSignal> {
  if (NativeLiftosaurAgeSignals == null) {
    return { kind: "unavailable" };
  }
  try {
    return AgeGate_parseNative(await NativeLiftosaurAgeSignals.check());
  } catch (e) {
    return { kind: "error", code: e instanceof Error ? e.message : "rejected" };
  }
}
