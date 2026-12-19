import { JSX, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Text } from "../primitives/text";
import { IRecapArtLabel, RecapArtLabel_rect } from "../../models/recap/recapArtLabel";
import { Tailwind_colors } from "../../utils/tailwindConfig";

interface IRecapArtLabelViewProps {
  label: IRecapArtLabel;
}

export function RecapArtLabelView(props: IRecapArtLabelViewProps): JSX.Element {
  const [size, setSize] = useState<{ width: number; height: number } | undefined>(undefined);
  const rect = size != null ? RecapArtLabel_rect(size, props.label) : undefined;
  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      onLayout={(e) => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
    >
      {rect != null && (
        <View
          className="items-center justify-center"
          style={{ position: "absolute", left: rect.left, top: rect.top, width: rect.width, height: rect.height }}
        >
          <Text
            numberOfLines={3}
            className="font-bold text-center"
            style={{
              fontSize: rect.fontSize,
              lineHeight: rect.fontSize * 1.1,
              color: Tailwind_colors().darkgray[950],
            }}
          >
            {props.label.text}
          </Text>
        </View>
      )}
    </View>
  );
}
