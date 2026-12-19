import { JSX } from "react";
import { Animated } from "react-native";
import { IRecapMotion } from "../../models/recap/recapMotion";
import {
  IRecapCalendarLayout,
  RecapCalendarLayout_endMs,
  RecapCalendarLayout_labelsAtMs,
} from "../../models/recap/recapCalendarLayout";
import { RecapTimeline_window, useRecapTimeline } from "./useRecapTimeline";

interface IRecapCalendarLabelsProps {
  layout: IRecapCalendarLayout;
  motion: IRecapMotion;
  color: string;
}

const FADE_MS = 500;

export function RecapCalendarLabels(props: IRecapCalendarLabelsProps): JSX.Element {
  const t = useRecapTimeline(props.motion, RecapCalendarLayout_endMs());
  const opacity = RecapTimeline_window(t, RecapCalendarLayout_labelsAtMs(), FADE_MS, 0, 0.6);
  return (
    <>
      {props.layout.months.map((m) => (
        <Animated.Text
          key={m.label}
          allowFontScaling={false}
          style={{
            position: "absolute",
            left: m.x,
            top: m.y,
            width: m.width,
            fontSize: 9,
            fontWeight: "700",
            color: props.color,
            opacity,
          }}
        >
          {m.label}
        </Animated.Text>
      ))}
    </>
  );
}
