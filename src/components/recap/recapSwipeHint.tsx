import { JSX, useEffect, useRef } from "react";
import { Animated, Easing } from "react-native";
import { Text } from "../primitives/text";
import { IconArrowUp } from "../icons/iconArrowUp";
import { IRecapMotion } from "../../models/recap/recapMotion";

interface IRecapSwipeHintProps {
  text: string;
  color: string;
  delayMs: number;
  motion: IRecapMotion;
  bottom: number;
}

const BOUNCE_PX = 8;
const BOUNCE_MS = 600;

export function RecapSwipeHint(props: IRecapSwipeHintProps): JSX.Element {
  const shown = useRef(new Animated.Value(props.motion === "play" ? 0 : 1)).current;
  const bounce = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (props.motion !== "play") {
      shown.setValue(1);
      bounce.setValue(0);
      return undefined;
    }
    shown.setValue(0);
    const animation = Animated.sequence([
      Animated.timing(shown, { toValue: 1, delay: props.delayMs, duration: 400, useNativeDriver: true }),
      Animated.loop(
        Animated.sequence([
          Animated.timing(bounce, {
            toValue: 1,
            duration: BOUNCE_MS,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(bounce, {
            toValue: 0,
            duration: BOUNCE_MS,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: true,
          }),
        ])
      ),
    ]);
    animation.start();
    return () => animation.stop();
  }, [props.motion, props.delayMs]);

  return (
    <Animated.View
      pointerEvents="none"
      className="absolute items-center"
      style={{
        left: 0,
        right: 0,
        bottom: props.bottom,
        opacity: shown,
        transform: [{ translateY: bounce.interpolate({ inputRange: [0, 1], outputRange: [0, -BOUNCE_PX] }) }],
      }}
    >
      <IconArrowUp color={props.color} style={{ width: 26, height: 16 }} />
      <Text className="mt-1 text-sm font-bold" style={{ color: props.color }}>
        {props.text}
      </Text>
    </Animated.View>
  );
}
