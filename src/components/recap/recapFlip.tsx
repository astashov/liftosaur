import { JSX, ReactNode, useEffect, useRef } from "react";
import { Animated, Easing, Pressable, StyleSheet, View } from "react-native";
import { Text } from "../primitives/text";
import { IRecapBarView } from "../../models/recap/recapCardView";
import { RecapTextFit_font, RecapTextFit_wrap } from "../../models/recap/recapTextFit";
import { useRemScale } from "../../utils/useRem";
import { RecapContentEnd } from "./recapShareMark";

interface IRecapFlipProps {
  flipped: boolean;
  onToggle: () => void;
  disabled: boolean;
  still: boolean;
  front: ReactNode;
  back: ReactNode;
}

const FLIP_MS = 600;

export function RecapFlip(props: IRecapFlipProps): JSX.Element {
  const turn = useRef(new Animated.Value(props.flipped ? 1 : 0)).current;
  useEffect(() => {
    if (props.still) {
      turn.stopAnimation();
      turn.setValue(props.flipped ? 1 : 0);
      return undefined;
    }
    const animation = Animated.timing(turn, {
      toValue: props.flipped ? 1 : 0,
      duration: FLIP_MS,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [props.flipped, props.still, turn]);
  const face = (from: string, to: string, visible: number[]): object => ({
    backfaceVisibility: "hidden",
    opacity: turn.interpolate({ inputRange: [0, 0.5, 0.5001, 1], outputRange: visible }),
    transform: [{ perspective: 1200 }, { rotateY: turn.interpolate({ inputRange: [0, 1], outputRange: [from, to] }) }],
  });
  return (
    <Pressable testID="recap-flip" className="flex-1 w-full" onPress={props.onToggle} disabled={props.disabled}>
      <Animated.View style={[StyleSheet.absoluteFill, face("0deg", "180deg", [1, 1, 0, 0])]}>
        {props.front}
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, face("-180deg", "0deg", [0, 0, 1, 1])]}>
        {props.back}
      </Animated.View>
    </Pressable>
  );
}

interface IRecapBarsProps {
  title: string;
  subtitle?: string;
  bars: IRecapBarView[];
  color: string;
  accent: string;
  width: number;
  topInset: number;
  showHint: boolean;
  onContentBottom?: (y: number) => void;
}

const BAR_AREA = 260;
const MIN_BAR = 0.08;
const PADDING_X = 24;
const BAR_GAP = 10;
const MAX_COLUMN = 74;
const VALUE_FONT = 12;
const LABEL_FONT = 14;

export function RecapBars(props: IRecapBarsProps): JSX.Element {
  const scale = useRemScale();
  const column = Math.min(MAX_COLUMN, (props.width - PADDING_X * 2) / props.bars.length);
  const textStyle = (texts: string[], font: number): { fontSize: number; lineHeight: number; color: string } => {
    const fontSize = RecapTextFit_font(texts, column, font * scale);
    return { fontSize, lineHeight: fontSize * 1.5, color: props.color };
  };
  const valueStyle = textStyle(
    props.bars.map((b) => b.value),
    VALUE_FONT
  );
  const labelStyle = textStyle(
    props.bars.map((b) => b.label),
    LABEL_FONT
  );
  return (
    <View className="items-center flex-1 px-6" style={{ paddingTop: props.topInset + 56 }}>
      <Text className="text-2xl font-bold text-center" style={{ color: props.color }}>
        {RecapTextFit_wrap(props.title)}
      </Text>
      {props.subtitle != null && (
        <Text className="mt-1 text-base text-center" style={{ color: props.color }}>
          {props.subtitle}
        </Text>
      )}
      <View className="flex-row items-end justify-center mt-10">
        {props.bars.map((bar, i) => (
          <View key={i} className="items-center" style={{ width: column }}>
            <Text className="mb-1 font-bold" numberOfLines={1} style={valueStyle}>
              {bar.value}
            </Text>
            <View
              style={{
                width: column - BAR_GAP,
                height: bar.missing ? 0 : Math.max(MIN_BAR, bar.height) * BAR_AREA,
                borderTopLeftRadius: 6,
                borderTopRightRadius: 6,
                backgroundColor: props.accent,
                opacity: bar.current ? 1 : 0.4,
              }}
            />
            <Text className="mt-1 font-bold" numberOfLines={1} style={labelStyle}>
              {bar.label}
            </Text>
          </View>
        ))}
      </View>
      {props.showHint && (
        <Text className="mt-8 text-sm text-center" style={{ color: props.color, opacity: 0.7 }}>
          Tap to flip back
        </Text>
      )}
      <RecapContentEnd onBottom={props.onContentBottom} />
    </View>
  );
}
