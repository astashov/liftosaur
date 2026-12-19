import { JSX, useEffect, useMemo } from "react";
import { StyleSheet } from "react-native";
import { BlurStyle, Canvas, Picture, Skia, createPicture } from "@shopify/react-native-skia";
import { Easing, useDerivedValue, useSharedValue, withTiming } from "react-native-reanimated";
import { IRecapMotion } from "../../models/recap/recapMotion";
import {
  IRecapCalendarLayout,
  RecapCalendarLayout_dot,
  RecapCalendarLayout_endMs,
  RecapCalendarLayout_view,
} from "../../models/recap/recapCalendarLayout";
import { IRecapCalendarCanvasProps } from "./recapCalendarCanvasProps";
import { Tailwind_colors } from "../../utils/tailwindConfig";

const NOT_LIT = 1e12;
const UNLIT_ALPHA = 0.12;
const GLOW_ALPHA = 0.9;

function startMs(motion: IRecapMotion): number {
  return motion === "final" ? RecapCalendarLayout_endMs() : -1;
}

function points(layout: IRecapCalendarLayout, originX: number, originY: number): number[] {
  const out: number[] = [];
  for (const c of layout.cells) {
    out.push(originX + c.x, originY + c.y, c.r, c.litAtMs === Infinity ? NOT_LIT : c.litAtMs);
  }
  return out;
}

export function RecapCalendarCanvas(props: IRecapCalendarCanvasProps): JSX.Element {
  const { layout, motion, width, height, originX, originY } = props;
  const elapsed = useSharedValue(startMs(motion));
  const cells = useMemo(() => points(layout, originX, originY), [layout, originX, originY]);
  const firstX = originX + layout.firstX;
  const firstY = originY + layout.firstY;
  const lit = Tailwind_colors().orange[400];
  const litNear = Tailwind_colors().orange[300];
  const unlit = Tailwind_colors().white;

  useEffect(() => {
    elapsed.value = startMs(motion);
    if (motion === "play") {
      const end = RecapCalendarLayout_endMs();
      elapsed.value = 0;
      elapsed.value = withTiming(end, { duration: end, easing: Easing.linear });
    }
  }, [motion, elapsed]);

  const picture = useDerivedValue(() => {
    const t = elapsed.value;
    return createPicture(
      (canvas) => {
        const view = RecapCalendarLayout_view(t, width / 2, height / 2, firstX, firstY, width);
        const paint = Skia.Paint();
        paint.setAntiAlias(true);
        for (let i = 0; i < cells.length; i += 4) {
          const dot = RecapCalendarLayout_dot(
            cells[i],
            cells[i + 1],
            cells[i + 2],
            cells[i + 3],
            t,
            firstX,
            firstY,
            view
          );
          if (dot.x < -dot.r || dot.x > width + dot.r || dot.y < -dot.r || dot.y > height + dot.r) {
            continue;
          }
          if (dot.lit && dot.glow > 0.5) {
            const glow = Skia.Paint();
            glow.setAntiAlias(true);
            glow.setColor(Skia.Color(lit));
            glow.setAlphaf(GLOW_ALPHA);
            glow.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, dot.glow / 2, true));
            canvas.drawCircle(dot.x, dot.y, dot.r, glow);
          }
          paint.setColor(Skia.Color(dot.lit ? (dot.near > 0.3 ? litNear : lit) : unlit));
          paint.setAlphaf(dot.lit ? 1 : UNLIT_ALPHA);
          canvas.drawCircle(dot.x, dot.y, dot.r, paint);
        }
      },
      { width, height }
    );
  });

  return (
    <Canvas style={[StyleSheet.absoluteFill, { width, height }]} pointerEvents="none">
      <Picture picture={picture} />
    </Canvas>
  );
}
