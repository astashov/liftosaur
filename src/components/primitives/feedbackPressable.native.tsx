import { JSX, ReactNode, useMemo, useState } from "react";
import { AccessibilityState, Platform, Pressable, StyleSheet, ViewStyle } from "react-native";
import { Gesture, GestureDetector, Pressable as GHPressable } from "react-native-gesture-handler";
import Animated, {
  SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { withUniwind } from "uniwind";
import {
  Motion_cardPressDelayMs,
  Motion_cardPressScale,
  Motion_iconPressDim,
  Motion_iconPressScale,
  Motion_ms,
  Motion_pressDim,
  Motion_pressScale,
} from "../../utils/motion";
import { Tailwind_semantic } from "../../utils/tailwindConfig";
import { IFeedbackPressableProps } from "./feedbackPressableProps";
import { PressProgressContext } from "./pressProgressContext";

export type { IFeedbackPressableProps } from "./feedbackPressableProps";

const StyledAnimatedPressable = withUniwind(Animated.createAnimatedComponent(Pressable));
const StyledStickyPressable = withUniwind(GHPressable);

const PRESS_MAX_DISTANCE = 20;
const ROW_HIGHLIGHT_OUTSET = 8;
// The gesture only animates and never activates, so Pressable still owns the press. Its onPress runs
// inside a touch event, where React applies a dispatch before a following navigation renders.
export function FeedbackPressable(props: IFeedbackPressableProps): JSX.Element {
  return props.isSticky && Platform.OS === "android" ? (
    <StickyFeedbackPressable {...props} />
  ) : (
    <GestureFeedbackPressable {...props} />
  );
}

function GestureFeedbackPressable(props: IFeedbackPressableProps): JSX.Element {
  const isInactive = !!props.disabled || !!props.isBusy;
  const kind = props.kind;
  const pressed = useSharedValue(0);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const isTap = useSharedValue(false);
  const isReleased = useSharedValue(true);
  const feedback = useMemo(
    () =>
      Gesture.Manual()
        .enabled(!isInactive)
        .hitSlop(props.hitSlop ?? 0)
        .onTouchesDown((e) => {
          const touch = e.allTouches[0];
          if (touch == null) {
            return;
          }
          startX.value = touch.absoluteX;
          startY.value = touch.absoluteY;
          isTap.value = true;
          isReleased.value = false;
          const pressIn = withTiming(1, { duration: Motion_ms.micro });
          pressed.value = kind === "card" || kind === "row" ? withDelay(Motion_cardPressDelayMs, pressIn) : pressIn;
        })
        .onTouchesMove((e) => {
          const touch = e.allTouches[0];
          if (touch == null) {
            return;
          }
          const dx = touch.absoluteX - startX.value;
          const dy = touch.absoluteY - startY.value;
          if (isTap.value && dx * dx + dy * dy > PRESS_MAX_DISTANCE * PRESS_MAX_DISTANCE) {
            isTap.value = false;
            pressed.value = withTiming(0, { duration: Motion_ms.micro });
          }
        })
        .onTouchesUp((_e, manager) => {
          isReleased.value = true;
          if (isTap.value) {
            const remainingMs = Motion_ms.micro * (1 - pressed.value);
            pressed.value = withSequence(
              withTiming(1, { duration: remainingMs }),
              withTiming(0, { duration: kind === "row" ? Motion_ms.sheet : Motion_ms.micro })
            );
          }
          manager.fail();
        })
        .onTouchesCancelled((_e, manager) => {
          isTap.value = false;
          pressed.value = withTiming(0, { duration: Motion_ms.micro });
          manager.fail();
        })
        .onFinalize(() => {
          if (!isReleased.value) {
            pressed.value = withTiming(0, { duration: Motion_ms.micro });
          }
        }),
    [isInactive, props.hitSlop, pressed, startX, startY, isTap, isReleased, kind]
  );

  const baseOpacity = staticOpacity(props.style);
  const pressedStyle = useAnimatedStyle(() => pressStyle(kind, pressed.value, baseOpacity));

  return (
    <GestureDetector gesture={feedback}>
      <StyledAnimatedPressable
        className={props.className}
        style={[props.style, pressedStyle]}
        onPress={props.onPress}
        disabled={isInactive}
        hitSlop={props.hitSlop}
        accessibilityRole={props.accessibilityRole ?? "button"}
        accessibilityLabel={props.accessibilityLabel}
        accessibilityState={accessibilityState(props)}
        testID={props.testID}
      >
        <PressContent kind={kind} pressed={pressed}>
          {props.children}
        </PressContent>
      </StyledAnimatedPressable>
    </GestureDetector>
  );
}

// RN Pressable drops presses inside a pinned sticky header on Android (facebook/react-native#51290, still open
// in 0.84), so these sites use the RNGH Pressable. It has no ref for an animated style, so the root snaps.
function StickyFeedbackPressable(props: IFeedbackPressableProps): JSX.Element {
  const kind = props.kind;
  const pressed = useSharedValue(0);
  const [isPressed, setIsPressed] = useState(false);
  const baseOpacity = staticOpacity(props.style);
  return (
    <StyledStickyPressable
      className={props.className}
      style={[props.style, pressStyle(kind, isPressed ? 1 : 0, baseOpacity)]}
      onPressIn={() => {
        setIsPressed(true);
        pressed.value = withTiming(1, { duration: Motion_ms.micro });
      }}
      onPressOut={() => {
        setIsPressed(false);
        pressed.value = withTiming(0, { duration: kind === "row" ? Motion_ms.sheet : Motion_ms.micro });
      }}
      onPress={props.onPress}
      disabled={!!props.disabled || !!props.isBusy}
      hitSlop={props.hitSlop}
      accessibilityRole={props.accessibilityRole ?? "button"}
      accessibilityLabel={props.accessibilityLabel}
      accessibilityState={accessibilityState(props)}
      testID={props.testID}
    >
      <PressContent kind={kind} pressed={pressed}>
        {props.children}
      </PressContent>
    </StyledStickyPressable>
  );
}

function PressContent(props: {
  kind: IFeedbackPressableProps["kind"];
  pressed: SharedValue<number>;
  children?: ReactNode;
}): JSX.Element {
  const pressed = props.pressed;
  const highlightStyle = useAnimatedStyle(() => ({ opacity: pressed.value }));
  return (
    <>
      {props.kind === "row" && (
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              left: -ROW_HIGHLIGHT_OUTSET,
              right: -ROW_HIGHLIGHT_OUTSET,
              borderRadius: ROW_HIGHLIGHT_OUTSET,
              backgroundColor: Tailwind_semantic().background.neutral,
            },
            highlightStyle,
          ]}
        />
      )}
      <PressProgressContext.Provider value={pressed}>{props.children}</PressProgressContext.Provider>
    </>
  );
}

function staticOpacity(style: IFeedbackPressableProps["style"]): number {
  const opacity = StyleSheet.flatten(style)?.opacity;
  return typeof opacity === "number" ? opacity : 1;
}

function accessibilityState(props: IFeedbackPressableProps): AccessibilityState {
  return { disabled: !!props.disabled, busy: !!props.isBusy, selected: props.isSelected };
}

function pressStyle(kind: IFeedbackPressableProps["kind"], p: number, baseOpacity: number): ViewStyle {
  "worklet";
  if (kind === "scale") {
    return { transform: [{ scale: 1 - (1 - Motion_pressScale) * p }] };
  }
  if (kind === "card") {
    return { transform: [{ scale: 1 - (1 - Motion_cardPressScale) * p }] };
  }
  if (kind === "icon") {
    return {
      opacity: baseOpacity * (1 - (1 - Motion_iconPressDim) * p),
      transform: [{ scale: 1 - (1 - Motion_iconPressScale) * p }],
    };
  }
  if (kind === "row") {
    return {};
  }
  return { opacity: baseOpacity * (1 - (1 - Motion_pressDim) * p) };
}
