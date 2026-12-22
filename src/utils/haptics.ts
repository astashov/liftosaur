import { Platform } from "react-native";
import ReactNativeHapticFeedback from "react-native-haptic-feedback";
import type { HapticFeedbackTypes } from "react-native-haptic-feedback";

export type IHapticKind = "selection" | "light" | "medium" | "success" | "warning";

const HAPTIC_TYPE: Record<IHapticKind, keyof typeof HapticFeedbackTypes> = {
  selection: "selection",
  light: "impactLight",
  medium: "impactMedium",
  success: "notificationSuccess",
  warning: "notificationWarning",
};

const HAPTIC_OPTIONS = { enableVibrateFallback: false, ignoreAndroidSystemSettings: false };

export function Haptics_shouldPlay(platform: string): boolean {
  return platform !== "web";
}

export function Haptics_play(kind: IHapticKind): void {
  if (!Haptics_shouldPlay(Platform.OS)) {
    return;
  }
  ReactNativeHapticFeedback.trigger(HAPTIC_TYPE[kind], HAPTIC_OPTIONS);
}
