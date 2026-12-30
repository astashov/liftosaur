import type { JSX } from "react";
import { View } from "react-native";
import { Circle, Path } from "../primitives/svg";
import { Text } from "../primitives/text";
import { IconSvg } from "./iconSvg";
import { Tailwind_semantic } from "../../utils/tailwindConfig";
import { useRemScale } from "../../utils/useRem";
import { Effort_closeness, Effort_rirLabel, Effort_zone, IEffortZone } from "../../models/effort";
import { SvgArc_fromTop } from "../../utils/svgArc";

interface IIconRirProps {
  rpe: number;
  size?: number;
}

const VIEW_SIZE = 24;
const RING_RADIUS = 10.5;
const RING_WIDTH = 2.5;
const NUMBER_TO_SIZE = 0.52;
const WIDE_NUMBER_TO_SIZE = 0.42;

function zoneColor(zone: IEffortZone): string {
  const sem = Tailwind_semantic();
  switch (zone) {
    case "failure":
      return sem.icon.red;
    case "near":
      return sem.border.current;
    case "moderate":
      return sem.icon.yellow;
    case "far":
      return sem.icon.light;
  }
}

export function IconRir(props: IIconRirProps): JSX.Element {
  const size = props.size ?? 24;
  const scale = useRemScale();
  const sem = Tailwind_semantic();
  const label = Effort_rirLabel(props.rpe);
  const zone = Effort_zone(props.rpe);
  const color = zoneColor(zone);
  const center = VIEW_SIZE / 2;
  const isFailure = zone === "failure";
  const fontSize = size * scale * (label.length > 1 ? WIDE_NUMBER_TO_SIZE : NUMBER_TO_SIZE);
  return (
    <View className="items-center justify-center">
      <IconSvg width={size} height={size} viewBox={`0 0 ${VIEW_SIZE} ${VIEW_SIZE}`} fill="none">
        {isFailure ? (
          <Circle cx={center} cy={center} r={RING_RADIUS + RING_WIDTH / 2} fill={color} />
        ) : (
          <>
            <Circle cx={center} cy={center} r={RING_RADIUS} stroke={sem.icon.light} strokeWidth={RING_WIDTH} />
            <Path
              d={SvgArc_fromTop(center, RING_RADIUS, Effort_closeness(props.rpe))}
              stroke={color}
              strokeWidth={RING_WIDTH}
              strokeLinecap="round"
            />
          </>
        )}
      </IconSvg>
      <View className="absolute inset-0 items-center justify-center">
        <Text
          className="font-bold"
          style={{
            fontSize,
            lineHeight: fontSize * 1.2,
            color: isFailure ? sem.text.primaryinverse : sem.text.primary,
          }}
        >
          {label}
        </Text>
      </View>
    </View>
  );
}
