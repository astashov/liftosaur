import { useEffect, useRef } from "react";
import { Animated, Easing } from "react-native";
import { IRecapMotion, RecapMotion_sampled } from "../../models/recap/recapMotion";

export function useRecapTimeline(motion: IRecapMotion, endMs: number): Animated.Value {
  const t = useRef(new Animated.Value(motion === "final" ? endMs : 0)).current;
  useEffect(() => {
    if (motion !== "play") {
      t.setValue(motion === "final" ? endMs : 0);
      return undefined;
    }
    t.setValue(0);
    const animation = Animated.timing(t, {
      toValue: endMs,
      duration: endMs,
      easing: Easing.linear,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [motion, endMs, t]);
  return t;
}

export function RecapTimeline_window(
  t: Animated.Value,
  startMs: number,
  durationMs: number,
  from: number,
  to: number,
  easing: (u: number) => number = Easing.linear
): Animated.AnimatedInterpolation<number> {
  return t.interpolate({
    ...RecapMotion_sampled(startMs, Math.max(1, durationMs), from, to, easing),
    extrapolate: "clamp",
  });
}
