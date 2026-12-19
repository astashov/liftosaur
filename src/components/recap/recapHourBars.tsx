import { JSX } from "react";
import { Animated, Easing, View } from "react-native";
import { Text } from "../primitives/text";
import {
  IRecapMotion,
  RecapMotion_endMs,
  RecapMotion_hourBar,
  RecapMotion_hourLabels,
} from "../../models/recap/recapMotion";
import { RecapTimeline_window, useRecapTimeline } from "./useRecapTimeline";

interface IRecapHourBarsProps {
  heights: number[];
  peak: boolean[];
  color: string;
  peakColor: string;
  motion: IRecapMotion;
}

const HEIGHT = 110;
const MIN_BAR = 3;
const LABELS = ["12 AM", "6 AM", "12 PM", "6 PM", "11 PM"];

export function RecapHourBars(props: IRecapHourBarsProps): JSX.Element {
  const windows = props.heights.map((_, i) => RecapMotion_hourBar(i));
  const t = useRecapTimeline(props.motion, RecapMotion_endMs([...windows, RecapMotion_hourLabels]));
  const labelsOpacity = RecapTimeline_window(
    t,
    RecapMotion_hourLabels.startMs,
    RecapMotion_hourLabels.durationMs,
    0,
    1
  );
  return (
    <View className="w-full mt-5">
      <View className="flex-row items-end w-full" style={{ height: HEIGHT, gap: 2 }}>
        {props.heights.map((h, i) => (
          <Animated.View
            key={i}
            style={{
              flex: 1,
              height: Math.max(MIN_BAR, h * HEIGHT),
              borderTopLeftRadius: 3,
              borderTopRightRadius: 3,
              backgroundColor: props.peak[i] ? props.peakColor : props.color,
              opacity: props.peak[i] ? 1 : 0.35,
              transformOrigin: "bottom",
              transform: [
                {
                  scaleY: RecapTimeline_window(
                    t,
                    windows[i].startMs,
                    windows[i].durationMs,
                    0,
                    1,
                    Easing.out(Easing.ease)
                  ),
                },
              ],
            }}
          />
        ))}
      </View>
      <Animated.View className="flex-row justify-between w-full mt-1" style={{ opacity: labelsOpacity }}>
        {LABELS.map((label) => (
          <Text key={label} className="text-xs font-bold" style={{ color: props.color }}>
            {label}
          </Text>
        ))}
      </Animated.View>
    </View>
  );
}
