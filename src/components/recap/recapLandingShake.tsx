import { JSX, ReactNode, useEffect } from "react";
import { Animated } from "react-native";
import { IRecapMotion, RecapMotion_landingShake, RecapMotion_shakeEndMs } from "../../models/recap/recapMotion";
import { useRecapTimeline } from "./useRecapTimeline";
import { ImpactHaptic_play } from "../../utils/impactHaptic";

interface IRecapLandingShakeProps {
  landings: number[];
  motion: IRecapMotion;
  children: ReactNode;
}

export function RecapLandingShake(props: IRecapLandingShakeProps): JSX.Element {
  const t = useRecapTimeline(props.motion, RecapMotion_shakeEndMs(props.landings));
  const shake = RecapMotion_landingShake(props.landings);
  const y = t.interpolate({ inputRange: shake.inputRange, outputRange: shake.outputRange, extrapolate: "clamp" });
  const x = t.interpolate({ inputRange: shake.inputRange, outputRange: shake.sideRange, extrapolate: "clamp" });

  useEffect(() => {
    if (props.motion !== "play") {
      return undefined;
    }
    const timers = props.landings.map((ms) => setTimeout(ImpactHaptic_play, ms));
    return () => timers.forEach(clearTimeout);
  }, [props.motion, props.landings]);

  return (
    <Animated.View className="flex-1" style={{ transform: [{ translateX: x }, { translateY: y }] }}>
      {props.children}
    </Animated.View>
  );
}
