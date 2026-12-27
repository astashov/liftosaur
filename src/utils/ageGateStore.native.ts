import { createMMKV } from "react-native-mmkv";
import { AgeGate_isDecision, IAgeGateDecision } from "../models/ageGate";

const DECISION_KEY = "decision";

function storage(): ReturnType<typeof createMMKV> {
  return createMMKV({ id: "liftosaur.agegate" });
}

export function AgeGateStore_read(): IAgeGateDecision | undefined {
  try {
    const value = storage().getString(DECISION_KEY);
    return AgeGate_isDecision(value) ? value : undefined;
  } catch {
    return undefined;
  }
}

export function AgeGateStore_write(decision: IAgeGateDecision): void {
  try {
    storage().set(DECISION_KEY, decision);
  } catch {}
}
