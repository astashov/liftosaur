import { Platform } from "react-native";
import { Easing, FadeIn, FadeOut, LinearTransition } from "react-native-reanimated";

const WORKOUT_LAYOUT_MS = 200;
// Native only: web renders the set menu as an inline dropdown that a clipped row would hide.
const isWeb = Platform.OS === "web";

export const MotionPresets_layout = isWeb
  ? undefined
  : LinearTransition.duration(WORKOUT_LAYOUT_MS).easing(Easing.linear);

export const MotionPresets_clip = isWeb ? undefined : ({ overflow: "hidden" } as const);

export const MotionPresets_fadeIn = isWeb ? undefined : FadeIn.duration(WORKOUT_LAYOUT_MS).easing(Easing.linear);

export const MotionPresets_fadeOut = isWeb ? undefined : FadeOut.duration(WORKOUT_LAYOUT_MS).easing(Easing.linear);

export const MotionPresets_rowEntering = isWeb ? undefined : FadeIn.duration(WORKOUT_LAYOUT_MS);

export const MotionPresets_rowExiting = isWeb ? undefined : FadeOut.duration(WORKOUT_LAYOUT_MS);
