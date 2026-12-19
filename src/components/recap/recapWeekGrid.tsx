import { JSX } from "react";
import { Animated, Easing, View } from "react-native";
import { Text } from "../primitives/text";
import { IRecapMotion, RecapMotion_endMs, RecapMotion_weekCell } from "../../models/recap/recapMotion";
import { IRecapCardView, IRecapWeekCell } from "../../models/recap/recapCardView";
import { Tailwind_colors } from "../../utils/tailwindConfig";
import { useRemScale } from "../../utils/useRem";
import { RecapTimeline_window, useRecapTimeline } from "./useRecapTimeline";

interface IRecapWeekGridProps {
  grid: NonNullable<IRecapCardView["weekGrid"]>;
  width: number;
  motion: IRecapMotion;
}

const POP = Easing.bezier(0.2, 1.8, 0.4, 1);
const LABEL_WIDTH = 30;
const COLUMN_GAP = 6;
const ROW_GAP = 7;

function cellStyle(cell: IRecapWeekCell): { backgroundColor: string; opacity: number; boxShadow?: string } {
  const c = Tailwind_colors();
  switch (cell) {
    case "streak":
      return { backgroundColor: c.orange[400], opacity: 1, boxShadow: `0 0 12px ${c.orange[400]}, 0 0 3px ${c.white}` };
    case "trained":
      return { backgroundColor: c.white, opacity: 0.8 };
    case "off":
      return { backgroundColor: c.white, opacity: 0.12 };
  }
}

export function RecapWeekGrid(props: IRecapWeekGridProps): JSX.Element {
  const { rows } = props.grid;
  const columns = rows[0]?.cells.length ?? 0;
  const windows = rows.flatMap((r, row) => r.cells.map((_, column) => RecapMotion_weekCell(row * columns + column)));
  const t = useRecapTimeline(props.motion, RecapMotion_endMs(windows));
  const labelWidth = LABEL_WIDTH * useRemScale();
  const size = (props.width - labelWidth - columns * COLUMN_GAP) / columns;
  return (
    <View className="mt-6" style={{ width: props.width, gap: ROW_GAP }}>
      {rows.map((r, row) => (
        <View key={r.label} className="flex-row items-center" style={{ gap: COLUMN_GAP }}>
          <Text
            className="text-xs font-bold"
            numberOfLines={1}
            style={{ width: labelWidth, color: Tailwind_colors().white, opacity: 0.55 }}
          >
            {r.label}
          </Text>
          {r.cells.map((cell, column) => {
            const w = windows[row * columns + column];
            return (
              <Animated.View
                key={column}
                style={{
                  width: size,
                  height: size,
                  borderRadius: size / 2,
                  ...cellStyle(cell),
                  transform: [{ scale: RecapTimeline_window(t, w.startMs, w.durationMs, 0, 1, POP) }],
                }}
              />
            );
          })}
        </View>
      ))}
    </View>
  );
}
