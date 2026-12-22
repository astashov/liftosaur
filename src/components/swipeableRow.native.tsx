import React, { JSX, useCallback, useContext, useRef } from "react";
import { View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { useSharedValue, useAnimatedStyle, withSpring, runOnJS } from "react-native-reanimated";
import { WorkoutScrollGestureContext } from "./workoutScrollGestureContext";
import { SwipeThreshold_crossed } from "../models/swipeThreshold";
import { Haptics_play } from "../utils/haptics";

interface ISwipeableRowProps {
  children: (props: {
    onPointerDown: (event: React.TouchEvent | React.PointerEvent) => void;
    onPointerUp: () => void;
    style: Record<string, unknown>;
    close: () => void;
    moveRef: React.RefObject<View | null>;
  }) => JSX.Element;
  width: number;
  onPointerDown?: () => void;
  openThreshold: number;
  closeThreshold: number;
  initiateTreshold: number;
  scrollThreshold: number;
  showHint?: boolean;
  onOpen?: () => void;
}

export function SwipeableRow(props: ISwipeableRowProps): JSX.Element {
  const { children, width, openThreshold, closeThreshold } = props;
  const translateX = useSharedValue(0);
  const isOpen = useSharedValue(false);
  const wasOpenAtStart = useSharedValue(false);
  const thresholdLatched = useSharedValue(false);
  const moveRef = useRef<View>(null);
  const scrollGesture = useContext(WorkoutScrollGestureContext);

  const springConfig = { damping: 25, stiffness: 300, overshootClamping: true };

  const close = useCallback(() => {
    translateX.value = withSpring(0, springConfig);
    isOpen.value = false;
  }, []);

  const firePointerDown = useCallback(() => {
    props.onPointerDown?.();
  }, [props.onPointerDown]);

  const fireOpen = useCallback(() => {
    props.onOpen?.();
  }, [props.onOpen]);

  let pan = Gesture.Pan()
    .activeOffsetX([-props.initiateTreshold, props.initiateTreshold])
    .failOffsetY([-props.scrollThreshold, props.scrollThreshold])
    .onStart(() => {
      wasOpenAtStart.value = isOpen.value;
      if (props.onPointerDown) {
        runOnJS(firePointerDown)();
      }
    })
    .onUpdate((e) => {
      const delta = e.translationX + (isOpen.value ? -width : 0);
      translateX.value = Math.max(-width, Math.min(0, delta));
      const threshold = SwipeThreshold_crossed(
        wasOpenAtStart.value,
        thresholdLatched.value,
        translateX.value,
        openThreshold
      );
      thresholdLatched.value = threshold.latched;
      if (threshold.shouldFeedback) {
        runOnJS(Haptics_play)("selection");
      }
    })
    .onFinalize((_e, success) => {
      thresholdLatched.value = false;
      if (!success) {
        translateX.value = withSpring(isOpen.value ? -width : 0, springConfig);
      }
    })
    .onEnd(() => {
      if (!isOpen.value && translateX.value < -openThreshold) {
        translateX.value = withSpring(-width, springConfig);
        isOpen.value = true;
        if (props.onOpen) {
          runOnJS(fireOpen)();
        }
      } else if (isOpen.value && translateX.value > -closeThreshold) {
        translateX.value = withSpring(0, springConfig);
        isOpen.value = false;
      } else {
        const target = isOpen.value ? -width : 0;
        translateX.value = withSpring(target, springConfig);
      }
    });

  if (scrollGesture) {
    pan = pan.blocksExternalGesture(scrollGesture as never);
  }

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  return (
    <View style={{ overflow: "hidden" }}>
      <GestureDetector gesture={pan}>
        <Animated.View style={animatedStyle}>
          {children({
            onPointerDown: () => {},
            onPointerUp: () => {},
            style: {},
            close,
            moveRef,
          })}
        </Animated.View>
      </GestureDetector>
    </View>
  );
}
