import { JSX, ReactNode, useContext } from "react";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { Motion_rowArrowPressScale } from "../../utils/motion";
import { PressProgressContext } from "./pressProgressContext";

export function PressNudge(props: { children?: ReactNode }): JSX.Element {
  const pressed = useContext(PressProgressContext);
  const nudgeStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + (Motion_rowArrowPressScale - 1) * (pressed?.value ?? 0) }],
  }));
  return <Animated.View style={nudgeStyle}>{props.children}</Animated.View>;
}
