import type { BoxShadowValue } from "react-native";

export type IElevationLevel = 1 | 2 | 3;
export type IElevationDirection = "down" | "up" | "around";

const OFFSET: Record<IElevationLevel, number> = { 1: 1, 2: 2, 3: 4 };
const BLUR: Record<IElevationLevel, number> = { 1: 4, 2: 6, 3: 12 };
const LIGHT_ALPHA: Record<IElevationLevel, number> = { 1: 0.1, 2: 0.2, 3: 0.25 };
const DARK_ALPHA: Record<IElevationLevel, number> = { 1: 0.12, 2: 0.18, 3: 0.22 };

function offsetY(level: IElevationLevel, direction: IElevationDirection): number {
  if (direction === "around") {
    return 0;
  }
  return direction === "up" ? -OFFSET[level] : OFFSET[level];
}

export function Elevation_shadow(
  level: IElevationLevel,
  direction: IElevationDirection,
  isDark: boolean
): BoxShadowValue[] {
  const color = isDark ? `rgba(255,255,255,${DARK_ALPHA[level]})` : `rgba(0,0,0,${LIGHT_ALPHA[level]})`;
  return [{ offsetX: 0, offsetY: offsetY(level, direction), blurRadius: BLUR[level], spreadDistance: 0, color }];
}
