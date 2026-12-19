import { JSX } from "react";
import { View } from "react-native";
import { Text } from "../primitives/text";
import { IRecapMotion, RecapMotion_statTile } from "../../models/recap/recapMotion";
import { RecapTextFit_font } from "../../models/recap/recapTextFit";
import { RecapEnter } from "./recapEnter";
import { Tailwind_colors } from "../../utils/tailwindConfig";

interface IRecapStatTilesProps {
  stats: Array<{ value: string; label: string }>;
  motion: IRecapMotion;
  valueColor: string;
  labelColor: string;
  width: number;
}

const GAP = 10;
const TILE_PADDING_X = 8;
const VALUE_FONT = 30;

export function RecapStatTiles(props: IRecapStatTilesProps): JSX.Element {
  const count = props.stats.length;
  const textWidth = (props.width - GAP * (count - 1)) / count - TILE_PADDING_X * 2;
  const fontSize = RecapTextFit_font(
    props.stats.map((s) => s.value),
    textWidth,
    VALUE_FONT
  );
  return (
    <View className="flex-row w-full mt-6" style={{ gap: GAP }}>
      {props.stats.map((stat, i) => (
        <RecapEnter key={stat.label} step={RecapMotion_statTile(i)} motion={props.motion} className="flex-1" grow>
          <View
            className="items-center justify-center py-4 rounded-2xl"
            style={{ flexGrow: 1, backgroundColor: Tailwind_colors().white, paddingHorizontal: TILE_PADDING_X }}
          >
            <Text
              numberOfLines={1}
              className="font-bold text-center"
              style={{ color: props.valueColor, fontSize, lineHeight: 36 }}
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
