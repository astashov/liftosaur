import { JSX } from "react";
import { Pressable } from "react-native";
import { IFeedbackPressableProps } from "./feedbackPressableProps";

export type { IFeedbackPressableProps } from "./feedbackPressableProps";

export function FeedbackPressable(props: IFeedbackPressableProps): JSX.Element {
  return (
    <Pressable
      className={props.className}
      style={props.style}
      onPress={props.onPress}
      disabled={!!props.disabled || !!props.isBusy}
      hitSlop={props.hitSlop}
      accessibilityRole={props.accessibilityRole ?? "button"}
      accessibilityLabel={props.accessibilityLabel}
      accessibilityState={{ disabled: !!props.disabled, busy: !!props.isBusy, selected: props.isSelected }}
      testID={props.testID}
      data-testid={props.testID}
      tabIndex={props.tabIndex}
      dataSet={props.dataSet}
    >
      {props.children}
    </Pressable>
  );
}
