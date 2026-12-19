import { JSX, useEffect, useRef, useState } from "react";
import { Animated, Easing, StyleProp, TextStyle } from "react-native";
import { Text } from "../primitives/text";
import {
  IRecapCount,
  IRecapMotion,
  RecapMotion_countReached,
  RecapMotion_countText,
} from "../../models/recap/recapMotion";

interface IRecapCountUpProps {
  count: IRecapCount;
  motion: IRecapMotion;
  className?: string;
  style?: StyleProp<TextStyle>;
}

const PULSE = Easing.bezier(0.2, 1.6, 0.4, 1);

export function RecapCountUp(props: IRecapCountUpProps): JSX.Element {
  const { count, motion } = props;
  const finalText = RecapMotion_countText(count, Infinity);
  const [text, setText] = useState(motion === "final" ? finalText : RecapMotion_countText(count, 0));
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (motion !== "play") {
      setText(motion === "final" ? finalText : RecapMotion_countText(count, 0));
      return undefined;
    }
    const start = Date.now();
    let frame: number | undefined;
    const tick = (): void => {
      const elapsed = Date.now() - start;
      setText(RecapMotion_countText(count, elapsed));
      if (RecapMotion_countReached(count, elapsed)) {
        setText(finalText);
        Animated.sequence([
          Animated.timing(pulse, { toValue: 1.18, duration: 180, easing: PULSE, useNativeDriver: true }),
          Animated.timing(pulse, { toValue: 1, duration: 270, easing: Easing.out(Easing.ease), useNativeDriver: true }),
        ]).start();
      } else {
        frame = requestAnimationFrame(tick);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => {
      if (frame != null) {
        cancelAnimationFrame(frame);
      }
    };
  }, [motion, count, finalText, pulse]);

  return (
    <Animated.View style={{ transform: [{ scale: pulse }] }}>
      <Text className={props.className} style={props.style}>
        {text}
      </Text>
    </Animated.View>
  );
}
