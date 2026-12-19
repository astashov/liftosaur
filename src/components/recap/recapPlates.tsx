import { JSX } from "react";
import { Animated, Easing } from "react-native";
import { G, Rect, Svg } from "../primitives/svg";
import { Tailwind_colors } from "../../utils/tailwindConfig";
import { IRecapMotion, RecapMotion_endMs, RecapMotion_plate } from "../../models/recap/recapMotion";
import { RecapTimeline_window, useRecapTimeline } from "./useRecapTimeline";

interface IRecapPlatesProps {
  plates: number;
  width: number;
  motion: IRecapMotion;
}

const VIEW_W = 360;
const VIEW_H = 200;
const CENTER_Y = 100;
const PLATE_W = 19;
const PLATE_H = 150;
const PLATE_GAP = 2;
const COLLAR_X = 92;
const SLIDE_FROM = 220;
const SLIDE_IN = Easing.bezier(0.2, 0.9, 0.3, 1.15);

export function RecapPlates(props: IRecapPlatesProps): JSX.Element {
  const c = Tailwind_colors();
  const ink = c.darkgray[950];
  const plate = c.darkgray[600];
  const k = props.width / VIEW_W;
  const height = VIEW_H * k;
  const plateWindows = Array.from({ length: props.plates }, (_, i) => RecapMotion_plate(i));
  const t = useRecapTimeline(props.motion, RecapMotion_endMs(plateWindows));
  return (
    <Animated.View style={{ width: props.width, height }}>
      <Svg width={props.width} height={height} viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} style={{ position: "absolute" }}>
        <Rect
          x={-10}
          y={CENTER_Y - 5}
          width={380}
          height={10}
          rx={5}
          fill={c.lightgray[300]}
          stroke={ink}
          strokeWidth={4}
        />
        {[-1, 1].map((side) => {
          const cx = 180 + side * (180 - COLLAR_X);
          return (
            <G key={side}>
              <Rect
                x={cx - 5}
                y={CENTER_Y - 16}
                width={10}
                height={32}
                rx={3}
                fill={plate}
                stroke={ink}
                strokeWidth={4}
              />
            </G>
          );
        })}
      </Svg>
      {[-1, 1].map((side) => {
        const cx = 180 + side * (180 - COLLAR_X);
        return plateWindows.map((w, i) => {
          const x = cx + side * (9 + i * (PLATE_W + PLATE_GAP)) - (side < 0 ? PLATE_W : 0);
          return (
            <Animated.View
              key={`${side}-${i}`}
              style={{
                position: "absolute",
                left: (x - 3) * k,
                top: (CENTER_Y - PLATE_H / 2 - 3) * k,
                opacity: RecapTimeline_window(t, w.startMs, 1, 0, 1),
                transform: [
                  { translateX: RecapTimeline_window(t, w.startMs, w.durationMs, side * SLIDE_FROM * k, 0, SLIDE_IN) },
                ],
              }}
            >
              <Svg width={(PLATE_W + 6) * k} height={(PLATE_H + 6) * k} viewBox={`-3 -3 ${PLATE_W + 6} ${PLATE_H + 6}`}>
                <Rect x={0} y={0} width={PLATE_W} height={PLATE_H} rx={6} fill={plate} stroke={ink} strokeWidth={4} />
                <Rect x={5} y={12} width={3} height={PLATE_H - 24} rx={1.5} fill={c.white} opacity={0.18} />
              </Svg>
            </Animated.View>
          );
        });
      })}
    </Animated.View>
  );
}
