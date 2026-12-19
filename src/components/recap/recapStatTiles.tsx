import { JSX } from "react";
import { View } from "react-native";
import { Text } from "../primitives/text";
import { IRecapMotion, RecapMotion_statTile } from "../../models/recap/recapMotion";
import { RecapEnter } from "./recapEnter";
import { Tailwind_colors } from "../../utils/tailwindConfig";

interface IRecapStatTilesProps {
  stats: Array<{ value: string; label: string }>;
  motion: IRecapMotion;
  valueColor: string;
  labelColor: string;
}

export function RecapStatTiles(props: IRecapStatTilesProps): JSX.Element {
  return (
    <View className="flex-row w-full mt-6" style={{ gap: 10 }}>
      {props.stats.map((stat, i) => (
        <RecapEnter key={stat.label} step={RecapMotion_statTile(i)} motion={props.motion} className="flex-1">
          <View className="items-center px-2 py-4 rounded-2xl" style={{ backgroundColor: Tailwind_colors().white }}>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              className="font-bold text-center"
              style={{ color: props.valueColor, fontSize: 30, lineHeight: 36 }}
            >
              {stat.value}
            </Text>
            <Text className="text-sm text-center" style={{ color: props.labelColor }}>
              {stat.label}
            </Text>
          </View>
        </RecapEnter>
      ))}
    </View>
  );
}
