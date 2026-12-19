import { JSX } from "react";
import { StyleSheet, View } from "react-native";
import { Defs, LinearGradient, RadialGradient, Rect, Stop, Svg } from "../primitives/svg";

export function RecapLinearGradient(props: {
  id: string;
  colors: string[];
  angle?: "diagonal" | "horizontal" | "vertical";
}): JSX.Element {
  const end =
    props.angle === "horizontal"
      ? { x2: "1", y2: "0" }
      : props.angle === "vertical"
        ? { x2: "0", y2: "1" }
        : { x2: "1", y2: "1" };
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={props.id} x1="0" y1="0" {...end}>
            {props.colors.map((color, i) => (
              <Stop key={i} offset={i / Math.max(1, props.colors.length - 1)} stopColor={color} />
            ))}
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${props.id})`} />
      </Svg>
    </View>
  );
}

export function RecapRadialGradient(props: {
  id: string;
  colors: string[];
  cy: string;
  r: string;
  opacity?: number;
}): JSX.Element {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <RadialGradient id={props.id} cx="50%" cy={props.cy} r={props.r}>
            {props.colors.map((color, i) => (
              <Stop
                key={i}
                offset={i / Math.max(1, props.colors.length - 1)}
                stopColor={color}
                stopOpacity={i === props.colors.length - 1 && props.opacity != null ? props.opacity : 1}
              />
            ))}
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${props.id})`} />
      </Svg>
    </View>
  );
}
