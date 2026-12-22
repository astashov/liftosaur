import { JSX, useEffect, useRef, useState } from "react";
import { View, Pressable, Platform, Animated, useWindowDimensions } from "react-native";
import Reanimated, {
  Easing,
  FadeIn,
  FadeOut,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { Motion_ms } from "../utils/motion";
import { Elevation_shadow } from "../utils/elevation";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCustomKeyboardActiveId } from "../navigation/CustomKeyboardContext";
import { useActiveSheet } from "../navigation/ActiveSheetHeightContext";
import { useSystemKeyboardHeight } from "../utils/useSystemKeyboardHeight";
import { useTrackedState } from "../navigation/TrackedStateContext";
import { Text } from "./primitives/text";
import { TimeUtils_formatMMSS } from "../utils/time";
import { StringUtils_pad } from "../utils/string";
import { IDispatch } from "../ducks/types";
import { Thunk_playAudioNotification, Thunk_updateTimer, Thunk_checkSetTimer } from "../ducks/thunks";
import { IconTrash } from "./icons/iconTrash";
import { ButtonIcon } from "./buttonIcon";
import { IconBack } from "./icons/iconBack";
import { IHistoryRecord, ISettings, ISubscription } from "../types";
import { Reps_findNextEntryAndSetIndex } from "../models/set";
import { Progress_getCurrentProgress } from "../models/progress";
import { useTrackClick } from "../utils/clickTracking";
import { useRem, useRemScale } from "../utils/useRem";
import { TEXT_SIZE_MAX } from "../models/settings";
import { RestTimerProgress_at } from "../models/restTimerProgress";
import { Tailwind_colors, Tailwind_isDark } from "../utils/tailwindConfig";
import { RestTimerWidth_em } from "../models/restTimerWidth";

const TEXT_2XL_PX = 24;

const TRANSITION_MS = 220;
const RestTimerLayoutTransition =
  Platform.OS === "web" ? undefined : LinearTransition.duration(TRANSITION_MS).easing(Easing.inOut(Easing.quad));
const RestTimerContentEntering = Platform.OS === "web" ? undefined : FadeIn.duration(TRANSITION_MS);
const RestTimerContentExiting = Platform.OS === "web" ? undefined : FadeOut.duration(TRANSITION_MS / 2);

function useRestTimerProgressStyle(
  timerSince: number | undefined,
  timer: number | undefined
): ReturnType<typeof useAnimatedStyle> {
  const fraction = useSharedValue(0);
  // No cancelAnimation in cleanup: scheduleOnUI runs after the next .value write, so it stopped the new rest at 0.
  useEffect(() => {
    if (timerSince == null || timer == null) {
      return;
    }
    const progress = RestTimerProgress_at(timerSince, timer, Date.now());
    fraction.value = progress.fraction;
    if (progress.remainingMs > 0) {
      fraction.value = withTiming(1, { duration: progress.remainingMs, easing: Easing.linear });
    }
  }, [timerSince, timer, fraction]);
  return useAnimatedStyle(() => ({ transform: [{ scaleX: fraction.value }] }));
}

function useRestTimerTick(isActive: boolean): void {
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!isActive) {
      return undefined;
    }
    const intervalId = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(intervalId);
  }, [isActive]);
}

export function RestTimer_formatCompact(ms: number): string {
  const seconds = Math.floor((ms / 1000) % 60);
  const minutes = Math.floor(ms / 1000 / 60);
  return `${minutes}:${StringUtils_pad(seconds.toString(), 2)}`;
}

interface IProps {
  progress: IHistoryRecord;
  dispatch: IDispatch;
  subscription: ISubscription;
  settings: ISettings;
}

const PULSE_PEAK = 1.06;
export function RestTimer(props: IProps): JSX.Element | null {
  const prevProps = useRef<IProps>(props);
  const sentNotification = useRef<boolean>(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const trackClick = useTrackClick();
  const insets = useSafeAreaInsets();
  const keyboardActiveId = useCustomKeyboardActiveId();
  const systemKeyboardHeight = useSystemKeyboardHeight();
  const { height: windowHeight } = useWindowDimensions();
  const activeSheet = useActiveSheet();
  const expandedSpacing = useRem() >= TEXT_SIZE_MAX ? 4 : 8;
  const remScale = useRemScale();
  const activeSheetHeight = activeSheet.height;
  // The custom keyboard shows the timer inside it (see KeyboardRestTimer). The system keyboard pushes an
  // open sheet up over the floating timer. Stay mounted in both cases so the completion chirp still fires.
  const hideTimer =
    activeSheet.hidesFloatingUi ||
    activeSheetHeight > windowHeight * 0.5 ||
    keyboardActiveId != null ||
    systemKeyboardHeight > 0;
  const baseBottom = insets.bottom + 80;
  const targetBottom = Math.max(baseBottom, activeSheetHeight > 0 ? activeSheetHeight + 16 : 0);
  const animatedTargetBottom = useRef(new Animated.Value(targetBottom)).current;
  const animatedOpacity = useRef(new Animated.Value(1)).current;
  const wasHiddenRef = useRef(false);
  useEffect(() => {
    if (hideTimer) {
      animatedTargetBottom.setValue(targetBottom);
      animatedOpacity.setValue(0);
      wasHiddenRef.current = true;
    } else if (wasHiddenRef.current) {
      animatedTargetBottom.setValue(targetBottom);
      animatedOpacity.setValue(0);
      Animated.timing(animatedOpacity, { toValue: 1, duration: 200, useNativeDriver: false }).start();
      wasHiddenRef.current = false;
    } else {
      animatedOpacity.setValue(1);
      Animated.timing(animatedTargetBottom, {
        toValue: targetBottom,
        duration: 200,
        useNativeDriver: false,
      }).start();
    }
  }, [hideTimer, targetBottom, animatedTargetBottom, animatedOpacity]);
  const { progress } = props;
  const { timer, timerSince } = progress;

  useRestTimerTick(timerSince != null);
  const progressStyle = useRestTimerProgressStyle(timerSince, timer);
  const pulse = useSharedValue(1);
  const pulseStyle = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));

  useEffect(() => {
    if (timerSince != null) {
      const timeDifference = Date.now() - timerSince;
      const timerMs = timer != null ? timer * 1000 : 0;
      // Only play notification within 5s of completion; avoids repeat plays when syncing from another device past the threshold
      const maxNotificationWindowMs = 5000;
      if (
        timer != null &&
        timeDifference > timerMs &&
        timeDifference <= timerMs + maxNotificationWindowMs &&
        !sentNotification.current
      ) {
        if (!progress.ui?.nativeNotificationScheduled) {
          props.dispatch(Thunk_playAudioNotification());
        }
        pulse.value = withSequence(
          withTiming(PULSE_PEAK, { duration: Motion_ms.micro }),
          withTiming(1, { duration: Motion_ms.micro })
        );
        sentNotification.current = true;
      } else if (timer != null && timeDifference > timerMs + maxNotificationWindowMs) {
        sentNotification.current = true;
      }
      // Reset on any deadline change (start time OR duration), so extending the timer re-arms the chirp
      const prevDeadline =
        (prevProps.current.progress.timerSince ?? 0) + (prevProps.current.progress.timer ?? 0) * 1000;
      const currDeadline = (props.progress.timerSince ?? 0) + (props.progress.timer ?? 0) * 1000;
      if (prevDeadline !== currDeadline) {
        sentNotification.current = false;
      }
    }
    prevProps.current = props;
  });

  // The corner rest timer shows the rest for `auto` timed sets. Poll the model each tick so it advances
  // to the next set's work window when the rest expires; a cheap no-op otherwise (Progress_checkSetTimer).
  useEffect(() => {
    if (timer == null || timerSince == null) {
      return;
    }
    props.dispatch(Thunk_checkSetTimer());
  });

  if (timer == null || timerSince == null) {
    return null;
  }
  const pointerEventsMode = hideTimer ? "none" : "box-none";

  const { elapsedMs, isTimeOut } = RestTimerProgress_at(timerSince, timer, Date.now());
  const elapsedText = TimeUtils_formatMMSS(elapsedMs);
  const bgClass = isTimeOut ? "bg-background-darkred" : "bg-background-darkgray";
  const totalColorClass = isTimeOut ? "text-white" : "text-gray-300";
  const nextEntryAndSetIndex =
    progress.timerEntryIndex != null && progress.timerMode != null
      ? Reps_findNextEntryAndSetIndex(progress, progress.timerEntryIndex, progress.timerMode)
      : undefined;
  const expanded = (
    <View className="flex-row items-center" style={{ gap: expandedSpacing, padding: expandedSpacing }}>
      <ButtonIcon
        name="rest-timer-minus"
        testID="rest-timer-minus"
        accessibilityLabel="Minus 15 seconds"
        className="relative items-center justify-center px-1 min-w-scaled-10 min-h-scaled-10"
        onPress={() => {
          props.dispatch(
            Thunk_updateTimer(timer - 15, nextEntryAndSetIndex?.entryIndex, nextEntryAndSetIndex?.setIndex, false)
          );
        }}
      >
        <View className="absolute inset-0 rounded-lg bg-background-default" style={{ opacity: 0.2 }} />
        <Text numberOfLines={1} className="font-bold text-text-alwayswhite" style={{ userSelect: "none" }}>
          -15s
        </Text>
      </ButtonIcon>
      <ButtonIcon
        name="rest-timer-cancel"
        testID="rest-timer-cancel"
        accessibilityLabel="Stop rest timer"
        className="relative items-center justify-center min-w-scaled-10 min-h-scaled-10"
        onPress={() => {
          props.dispatch({ type: "StopTimer" });
        }}
      >
        <View className="absolute inset-0 rounded-lg bg-background-default" style={{ opacity: 0.2 }} />
        <IconTrash color="white" />
      </ButtonIcon>
      <Pressable
        data-testid="rest-timer-expanded"
        testID="rest-timer-expanded"
        className="items-center justify-center flex-1"
        onPress={() => setIsExpanded(false)}
      >
        <Text
          numberOfLines={1}
          data-testid="rest-timer-current"
          className="text-2xl font-bold text-text-alwayswhite"
          style={{ userSelect: "none" }}
        >
          {elapsedText}
        </Text>
        <Text
          numberOfLines={1}
          data-testid="rest-timer-total"
          className={`text-sm ${totalColorClass}`}
          style={{ userSelect: "none" }}
        >
          {TimeUtils_formatMMSS(timer * 1000)}
        </Text>
      </Pressable>
      <ButtonIcon
        name="rest-timer-collapse"
        testID="rest-timer-back"
        accessibilityLabel="Collapse rest timer"
        className="relative items-center justify-center min-w-scaled-10 min-h-scaled-10"
        onPress={() => setIsExpanded(false)}
      >
        <View className="absolute inset-0 rounded-lg bg-background-default" style={{ opacity: 0.2 }} />
        <View style={{ transform: [{ rotate: "180deg" }] }}>
          <IconBack color="white" />
        </View>
      </ButtonIcon>
      <ButtonIcon
        name="rest-timer-plus"
        testID="rest-timer-plus"
        accessibilityLabel="Plus 15 seconds"
        className="relative items-center justify-center px-1 min-w-scaled-10 min-h-scaled-10"
        onPress={() => {
          props.dispatch(
            Thunk_updateTimer(timer + 15, nextEntryAndSetIndex?.entryIndex, nextEntryAndSetIndex?.setIndex, false)
          );
        }}
      >
        <View className="absolute inset-0 rounded-lg bg-background-default" style={{ opacity: 0.2 }} />
        <Text numberOfLines={1} className="font-bold text-text-alwayswhite" style={{ userSelect: "none" }}>
          +15s
        </Text>
      </ButtonIcon>
    </View>
  );

  const collapsed = (
    <Pressable
      data-testid="rest-timer-collapsed"
      testID="rest-timer-collapsed"
      onPress={() => {
        trackClick("rest-timer-expand");
        setIsExpanded(true);
      }}
      className="items-center px-3 py-2 min-w-scaled-20"
    >
      <Text
        data-testid="rest-timer-current"
        numberOfLines={1}
        className="text-2xl font-bold text-center text-text-alwayswhite"
        style={{ minWidth: Math.ceil(RestTimerWidth_em(elapsedText) * TEXT_2XL_PX * remScale), userSelect: "none" }}
      >
        {elapsedText}
      </Text>
      <Text data-testid="rest-timer-total" numberOfLines={1} className={`text-sm ${totalColorClass} whitespace-nowrap`}>
        {TimeUtils_formatMMSS(timer * 1000)}
      </Text>
    </Pressable>
  );

  return (
    <Animated.View
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: animatedTargetBottom,
        zIndex: 30,
        opacity: animatedOpacity,
      }}
      pointerEvents={pointerEventsMode}
    >
      <Reanimated.View
        layout={RestTimerLayoutTransition}
        className={bgClass}
        style={[
          { boxShadow: Elevation_shadow(3, "around", Tailwind_isDark()) },
          pulseStyle,
          { borderRadius: 8 },
          isExpanded ? { marginHorizontal: expandedSpacing * 2 } : { alignSelf: "flex-end", marginRight: 16 },
        ]}
      >
        <Reanimated.View layout={RestTimerLayoutTransition} style={{ borderRadius: 8, overflow: "hidden" }}>
          <Reanimated.View
            layout={RestTimerLayoutTransition}
            pointerEvents="none"
            style={[
              { position: "absolute", left: 0, right: 0, top: 0 },
              isExpanded ? { height: 5, opacity: 0.6 } : { bottom: 0, opacity: isTimeOut ? 0 : 0.3 },
            ]}
          >
            <Reanimated.View
              style={[
                {
                  flex: 1,
                  backgroundColor: isExpanded ? Tailwind_colors().white : Tailwind_colors().black,
                  transformOrigin: "left",
                },
                progressStyle,
              ]}
            />
          </Reanimated.View>
          <Reanimated.View
            key={isExpanded ? "expanded" : "collapsed"}
            entering={RestTimerContentEntering}
            exiting={RestTimerContentExiting}
          >
            {isExpanded ? expanded : collapsed}
          </Reanimated.View>
        </Reanimated.View>
      </Reanimated.View>
    </Animated.View>
  );
}

export function KeyboardRestTimer(): JSX.Element | null {
  const state = useTrackedState();
  const progress = Progress_getCurrentProgress(state);
  const timer = progress?.timer;
  const timerSince = progress?.timerSince;
  useRestTimerTick(timerSince != null);

  if (timer == null || timerSince == null) {
    return null;
  }
  const { elapsedMs, isTimeOut } = RestTimerProgress_at(timerSince, timer, Date.now());
  return (
    <View pointerEvents="none" className="items-center absolute left-0 right-0 bottom-full mb-1">
      <Text
        data-testid="keyboard-rest-timer"
        testID="keyboard-rest-timer"
        numberOfLines={1}
        className={`text-xs font-bold ${isTimeOut ? "text-text-error" : "text-text-secondary"}`}
      >
        {RestTimer_formatCompact(elapsedMs)} /{RestTimer_formatCompact(timer * 1000)}
      </Text>
    </View>
  );
}
