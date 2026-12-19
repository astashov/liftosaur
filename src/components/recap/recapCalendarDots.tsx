import { JSX } from "react";
import { View } from "react-native";
import { IRecapCalendarCanvasProps } from "./recapCalendarCanvasProps";
import { Tailwind_colors } from "../../utils/tailwindConfig";

export function RecapCalendarDots(props: IRecapCalendarCanvasProps): JSX.Element {
  const { layout, originX, originY } = props;
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: originX, top: originY }}>
      {layout.cells.map((c, i) => (
        <View
          key={i}
          style={{
            position: "absolute",
            left: c.x - c.r * 0.92,
            top: c.y - c.r * 0.92,
            width: c.r * 1.84,
            height: c.r * 1.84,
            borderRadius: c.r,
            backgroundColor: c.count > 0 ? Tailwind_colors().orange[400] : Tailwind_colors().white,
            opacity: c.count > 0 ? 1 : 0.12,
          }}
        />
      ))}
    </View>
  );
}
