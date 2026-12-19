import { JSX } from "react";
import { Animated, View } from "react-native";
import { Text } from "../primitives/text";
import {
  IRecapMotion,
  RecapMotion_dropEase,
  RecapMotion_endMs,
  RecapMotion_programDropOf,
  RecapMotion_programMore,
} from "../../models/recap/recapMotion";
import { RecapEnter } from "./recapEnter";
import { IRecapListCard } from "../../models/recap/recapCardView";
import { RecapTimeline_window, useRecapTimeline } from "./useRecapTimeline";
import { Tailwind_colors } from "../../utils/tailwindConfig";
import { useRemScale } from "../../utils/useRem";
import { RecapTextFit_font } from "../../models/recap/recapTextFit";

interface IRecapProgramCardsProps {
  cards: IRecapListCard[];
  more?: string;
  motion: IRecapMotion;
  moreColor: string;
  width: number;
}

const FALL_FROM = -900;
const NAME_FONT = 16;
const NOTE_FONT = 14;

function backgrounds(): Array<{ bg: string; fg: string }> {
  const c = Tailwind_colors();
  return [
    { bg: c.orange[400], fg: c.darkgray[950] },
    { bg: c.purple[500], fg: c.white },
    { bg: c.yellow[50], fg: c.darkgray[950] },
  ];
}

export function RecapProgramCards(props: IRecapProgramCardsProps): JSX.Element {
  const { cards, motion } = props;
  const small = cards.length > 2;
  const palette = backgrounds();
  const drops = cards.map((_, i) => RecapMotion_programDropOf(i, cards.length));
  const t = useRecapTimeline(motion, RecapMotion_endMs(drops));
  const weeksSize = small ? 26 : 36;
  const scale = useRemScale();
  const paddingX = small ? 16 : 18;
  const textWidth = props.width - paddingX * 2;
  const nameSize = RecapTextFit_font(
    cards.map((c) => c.name),
    textWidth,
    NAME_FONT * scale,
    "bold",
    NAME_FONT
  );
  const noteSize = RecapTextFit_font(
    cards.map((c) => c.note ?? ""),
    textWidth,
    NOTE_FONT * scale,
    "regular"
  );

  return (
    <View className="w-full">
      {cards.map((card, i) => {
        const colors = palette[i % palette.length];
        const drop = drops[i];
        return (
          <Animated.View
            key={card.name}
            style={{
              marginTop: small ? 10 : 16,
              paddingVertical: small ? 10 : 16,
              paddingHorizontal: paddingX,
              borderRadius: small ? 18 : 24,
              backgroundColor: colors.bg,
              opacity: RecapTimeline_window(t, drop.startMs, 1, 0, 1),
              transform: [
                {
                  translateY: RecapTimeline_window(
                    t,
                    drop.startMs,
                    drop.durationMs,
                    FALL_FROM,
                    0,
                    RecapMotion_dropEase
                  ),
                },
              ],
            }}
          >
            <Text
              className="font-bold"
              numberOfLines={2}
              style={{ color: colors.fg, fontSize: nameSize, lineHeight: nameSize * 1.5 }}
            >
              {card.name}
            </Text>
            <Text
              className="font-bold"
              style={{ color: colors.fg, fontSize: weeksSize, lineHeight: Math.round(weeksSize * 1.25) }}
            >
              {card.weeks}
            </Text>
            {card.note != null && (
              <Text numberOfLines={1} style={{ color: colors.fg, fontSize: noteSize, lineHeight: noteSize * 1.45 }}>
                {card.note}
              </Text>
            )}
          </Animated.View>
        );
      })}
      {props.more != null && (
        <RecapEnter step={RecapMotion_programMore(cards.length)} motion={motion}>
          <Text className="mt-3 font-bold text-center" style={{ color: props.moreColor }}>
            {props.more}
          </Text>
        </RecapEnter>
      )}
    </View>
  );
}
