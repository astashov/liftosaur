import { Platform } from "react-native";
import ReactNativeHapticFeedback from "react-native-haptic-feedback";

export function ImpactHaptic_play(): void {
  if (Platform.OS === "web") {
    return;
  }
  ReactNativeHapticFeedback.trigger("impactHeavy", {
    enableVibrateFallback: false,
    ignoreAndroidSystemSettings: false,
  });
}
