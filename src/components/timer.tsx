import { JSX, useEffect, useRef, useState } from "react";
import { View, Animated, Platform } from "react-native";
import { ButtonIcon } from "./buttonIcon";
import { Text } from "./primitives/text";
import { TimeUtils_formatHH, TimeUtils_formatMM } from "../utils/time";
import { IconPlay } from "./icons/iconPlay";
import { IconPause } from "./icons/iconPause";
import { IIntervals } from "../types";
import { History_workoutTime, History_isPaused } from "../models/history";

interface IProps {
  startTime: number;
  endTime?: number;
  intervals?: IIntervals;
  onPauseResume: () => void;
}

export function Timer(props: IProps): JSX.Element {
  const intervalId = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const [, setTick] = useState<number>(0);
  const blinkOpacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (intervalId.current != null) {
      clearInterval(intervalId.current);
    }
    intervalId.current = setInterval(() => {
      setTick((t) => t + 1);
    }, 1000);
    return () => {
      if (intervalId.current != null) {
        clearInterval(intervalId.current);
      }
    };
  }, []);

  const workoutTime = History_workoutTime({
    startTime: props.startTime,
    endTime: props.endTime,
    intervals: props.intervals,
  });
  const isPaused = History_isPaused(props.intervals);

  useEffect(() => {
    if (isPaused) {
      blinkOpacity.setValue(1);
      return;
    }
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(blinkOpacity, { toValue: 0.3, duration: 500, useNativeDriver: Platform.OS !== "web" }),
        Animated.timing(blinkOpacity, { toValue: 1, duration: 500, useNativeDriver: Platform.OS !== "web" }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [isPaused, blinkOpacity]);

  return (
    <View className="flex-row items-center" style={{ marginLeft: -8 }}>
      <ButtonIcon
        name={isPaused ? "workout-timer-resume" : "workout-timer-pause"}
        accessibilityLabel={isPaused ? "Resume workout" : "Pause workout"}
        className="px-1"
        onPress={props.onPauseResume}
      >
        {isPaused ? <IconPlay color="#607284" size={16} /> : <IconPause color="#607284" size={16} />}
      </ButtonIcon>
      <Text className={`text-sm font-semibold ${isPaused ? "text-text-error" : "text-text-success"}`}>
        {TimeUtils_formatHH(workoutTime)}
        <Animated.Text style={{ opacity: blinkOpacity }}>:</Animated.Text>
        {TimeUtils_formatMM(workoutTime)} h
      </Text>
    </View>
  );
}
