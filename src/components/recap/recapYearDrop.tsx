import { JSX } from "react";
import { Animated, View } from "react-native";
import {
  IRecapMotion,
  RecapMotion_digitDrop,
  RecapMotion_dropEase,
  RecapMotion_endMs,
} from "../../models/recap/recapMotion";
import { RecapTimeline_window, useRecapTimeline } from "./useRecapTimeline";
import { Text_resolveFontFamily } from "../primitives/text";

interface IRecapYearDropProps {
  text: string;
  color: string;
  motion: IRecapMotion;
}

const FALL_FROM = -700;
const FONT_SIZE = 112;

export function RecapYearDrop(props: IRecapYearDropProps): JSX.Element {
  const digits = props.text.split("");
  const drops = digits.map((_, i) => RecapMotion_digitDrop(i));
  const t = useRecapTimeline(props.motion, RecapMotion_endMs(drops));

  return (
    <View className="flex-row mt-2">
      {digits.map((digit, i) => (
        <Animated.Text
          key={i}
          allowFontScaling={false}
          style={{
            fontFamily: Text_resolveFontFamily("font-bold"),
            fontWeight: "700",
            fontSize: FONT_SIZE,
            lineHeight: FONT_SIZE * 1.15,
            color: props.color,
            opacity: RecapTimeline_window(t, drops[i].startMs, 1, 0, 1),
            transform: [
              {
                translateY: RecapTimeline_window(
                  t,
                  drops[i].startMs,
                  drops[i].durationMs,
                  FALL_FROM,
                  0,
                  RecapMotion_dropEase
                ),
              },
            ],
          }}
        >
          {digit}
        </Animated.Text>
      ))}
    </View>
  );
}
