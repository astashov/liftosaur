import { JSX, ReactNode, useEffect, useMemo, useRef } from "react";
import { Animated, Easing, StyleProp, ViewStyle } from "react-native";
import { IRecapMotion, IRecapMotionStep } from "../../models/recap/recapMotion";

interface IRecapEnterProps {
  step?: IRecapMotionStep;
  motion: IRecapMotion;
  style?: StyleProp<ViewStyle>;
  className?: string;
  fill?: boolean;
  grow?: boolean;
  children: ReactNode;
}

const OVERSHOOT = Easing.bezier(0.2, 1.4, 0.4, 1);

export function RecapEnter(props: IRecapEnterProps): JSX.Element {
  const { step, motion } = props;
  const progress = useRef(new Animated.Value(motion === "final" || step == null ? 1 : 0)).current;

  const hasStep = step != null;
  const delayMs = step?.delayMs ?? 0;
  const durationMs = step?.durationMs ?? 0;
  const kind = step?.kind;
  useEffect(() => {
    if (!hasStep || motion === "final") {
      progress.setValue(1);
      return undefined;
    }
    progress.setValue(0);
    if (motion === "rest") {
      return undefined;
    }
    const animation = Animated.timing(progress, {
      toValue: 1,
      delay: delayMs,
      duration: durationMs,
      easing: kind === "fade" ? Easing.out(Easing.ease) : OVERSHOOT,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [motion, hasStep, delayMs, durationMs, kind, progress]);

  const stepBlur = step?.blur ?? 0;
  const animated = useMemo(() => {
    const opacity = progress.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: "clamp" });
    const transform =
      kind === "slam"
        ? [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [1.6, 1] }) }]
        : kind === "rise"
          ? [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) }]
          : [];
    return { opacity, transform };
  }, [progress, kind]);
  const blurFilter = useMemo(
    () => [{ blur: progress.interpolate({ inputRange: [0, 1], outputRange: [stepBlur, 0], extrapolate: "clamp" }) }],
    [progress, stepBlur]
  );

  if (step == null) {
    return (
      <Animated.View style={props.style} className={props.className}>
        {props.children}
      </Animated.View>
    );
  }
  return (
    <Animated.View className={props.className} style={[props.style, animated]}>
      {stepBlur > 0 ? (
        // RN 0.84 iOS resets a view's opacity to its rendered value on every blur update, so blur gets its own view.
        <Animated.View
          style={{ flex: props.fill ? 1 : undefined, flexGrow: props.grow ? 1 : undefined, filter: blurFilter }}
        >
          {props.children}
        </Animated.View>
      ) : (
        props.children
      )}
    </Animated.View>
  );
}
