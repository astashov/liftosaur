import { JSX, ReactNode } from "react";
import { Animated, Easing } from "react-native";
import { IRecapMotion, RecapMotion_endMs, RecapMotion_tradingEntrance } from "../../models/recap/recapMotion";
import { RecapTimeline_window, useRecapTimeline } from "./useRecapTimeline";

interface IRecapTradingEnterProps {
  motion: IRecapMotion;
  children: ReactNode;
}

const EASING = Easing.bezier(0.2, 1.2, 0.3, 1);
const FADE_MS = 300;

export function RecapTradingEnter(props: IRecapTradingEnterProps): JSX.Element {
  const w = RecapMotion_tradingEntrance;
  const t = useRecapTimeline(props.motion, RecapMotion_endMs([w]));
  return (
    <Animated.View
      style={{
        opacity: RecapTimeline_window(t, w.startMs, FADE_MS, 0, 1),
        transform: [
          { perspective: 1100 },
          { translateY: RecapTimeline_window(t, w.startMs, w.durationMs, 60, 0, EASING) },
          {
            rotateY: RecapTimeline_window(t, w.startMs, w.durationMs, -80, 0, EASING).interpolate({
              inputRange: [-80, 0],
              outputRange: ["-80deg", "0deg"],
            }),
          },
          { scale: RecapTimeline_window(t, w.startMs, w.durationMs, 0.75, 1, EASING) },
        ],
      }}
    >
      {props.children}
    </Animated.View>
  );
}
