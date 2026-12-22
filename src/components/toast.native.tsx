import { JSX, useCallback, useEffect, useRef } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { withUniwind } from "uniwind";
import { Text } from "./primitives/text";
import { IDispatch } from "../ducks/types";
import { IToast, updateState } from "../models/state";
import { Toast_clearIfCurrent, Toast_shouldDismiss } from "../models/toast";
import { Motion_ms } from "../utils/motion";

interface IProps {
  toast?: IToast;
  dispatch: IDispatch;
}

const StyledAnimatedView = withUniwind(Animated.View);

const VISIBLE_MS = 2500;
const HIDDEN_OFFSET_Y = 40;
const ENTER_SPRING = { damping: 16, stiffness: 220 };

export function Toast(props: IProps): JSX.Element | null {
  const { toast, dispatch } = props;
  const insets = useSafeAreaInsets();
  const translateY = useSharedValue(HIDDEN_OFFSET_Y);
  const opacity = useSharedValue(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const toastId = toast?.id;

  const clear = useCallback(
    (id: string) => updateState(dispatch, [Toast_clearIfCurrent(id)], "Dismiss toast"),
    [dispatch]
  );

  const dismiss = useCallback(() => {
    if (timerRef.current != null) {
      clearTimeout(timerRef.current);
      timerRef.current = undefined;
    }
    if (toastId == null) {
      return;
    }
    translateY.value = withTiming(HIDDEN_OFFSET_Y, { duration: Motion_ms.standard });
    opacity.value = withTiming(0, { duration: Motion_ms.standard }, (finished) => {
      if (finished) {
        runOnJS(clear)(toastId);
      }
    });
  }, [toastId, translateY, opacity, clear]);

  useEffect(() => {
    if (toastId == null) {
      return undefined;
    }
    translateY.value = HIDDEN_OFFSET_Y;
    opacity.value = 0;
    translateY.value = withSpring(0, ENTER_SPRING);
    opacity.value = withTiming(1, { duration: Motion_ms.standard });
    timerRef.current = setTimeout(dismiss, VISIBLE_MS);
    return () => {
      if (timerRef.current != null) {
        clearTimeout(timerRef.current);
        timerRef.current = undefined;
      }
    };
  }, [toastId, translateY, opacity, dismiss]);

  const pan = Gesture.Pan()
    .onUpdate((e) => {
      translateY.value = Math.max(0, e.translationY);
    })
    .onEnd((e) => {
      if (Toast_shouldDismiss(e.translationY, e.velocityY)) {
        runOnJS(dismiss)();
      } else {
        translateY.value = withSpring(0, ENTER_SPRING);
      }
    });
  const tap = Gesture.Tap().onEnd((_e, success) => {
    if (success) {
      runOnJS(dismiss)();
    }
  });
  const gesture = Gesture.Exclusive(pan, tap);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  if (toast == null) {
    return null;
  }

  return (
    <View
      pointerEvents="box-none"
      style={{ position: "absolute", left: 0, right: 0, bottom: (insets.bottom || 12) + 16, alignItems: "center" }}
    >
      <GestureDetector gesture={gesture}>
        <StyledAnimatedView
          className="px-4 py-3 rounded-xl bg-background-darkgray min-h-scaled-16 flex-row items-center justify-center opacity-95"
          style={[{ width: "90%" }, animatedStyle]}
          testID="toast"
          accessible={true}
          accessibilityRole="alert"
          accessibilityLabel={toast.message}
        >
          <Text className="text-sm font-semibold text-center text-text-alwayswhite" numberOfLines={2}>
            {toast.message}
          </Text>
        </StyledAnimatedView>
      </GestureDetector>
    </View>
  );
}
