import { JSX, useContext } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { SharedValue, useAnimatedStyle } from "react-native-reanimated";
import { FeedbackPressable } from "./primitives/feedbackPressable";
import { WorkoutTabStopContext } from "./workoutTabStopContext";
import { IconCheckCircle } from "./icons/iconCheckCircle";
import { IconPlayCircle } from "./icons/iconPlayCircle";
import { WorkoutExerciseUtils_getIconColor } from "../utils/workoutExerciseUtils";
import { IProgressMode, ISet } from "../types";

interface IWorkoutSetCheckButtonProps {
  set: ISet;
  type: IProgressMode;
  size: number;
  className: string;
  checkPulse: SharedValue<number>;
  onCompleteSet: () => void;
}

const TAB_STOP = { tabStop: "1" };
const CHECK_POP_GROWTH = 0.2;
const RIPPLE_END_SCALE = 1.8;
const RIPPLE_START_OPACITY = 0.6;
const RIPPLE_BORDER_WIDTH = 2;

export function WorkoutSetCheckButton(props: IWorkoutSetCheckButtonProps): JSX.Element {
  const { set, checkPulse } = props;
  const tabIndex = useContext(WorkoutTabStopContext);
  const popStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + CHECK_POP_GROWTH * Math.sin(Math.PI * Math.min(checkPulse.value * 2, 1)) }],
  }));
  const rippleStyle = useAnimatedStyle(() => ({
    opacity: RIPPLE_START_OPACITY * (1 - checkPulse.value),
    transform: [{ scale: 1 + (RIPPLE_END_SCALE - 1) * checkPulse.value }],
  }));
  const iconColor = WorkoutExerciseUtils_getIconColor([set], props.type === "warmup");
  if (props.type === "workout" && set.setTimer != null && !set.isCompleted) {
    return (
      <FeedbackPressable
        kind="scale"
        tabIndex={tabIndex}
        dataSet={TAB_STOP}
        className={props.className}
        testID="start-set-timer"
        accessibilityLabel="Start set timer"
        onPress={props.onCompleteSet}
      >
        <IconPlayCircle size={props.size} color={WorkoutExerciseUtils_getIconColor([set], false)} />
      </FeedbackPressable>
    );
  }
  return (
    <FeedbackPressable
      kind="scale"
      tabIndex={tabIndex}
      dataSet={TAB_STOP}
      className={props.className}
      testID="complete-set"
      accessibilityLabel="Complete set"
      onPress={props.onCompleteSet}
    >
      <View>
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { borderRadius: props.size / 2, borderWidth: RIPPLE_BORDER_WIDTH, borderColor: iconColor },
            rippleStyle,
          ]}
        />
        <Animated.View style={popStyle}>
          <IconCheckCircle size={props.size} isChecked={true} color={iconColor} />
        </Animated.View>
      </View>
    </FeedbackPressable>
  );
}
