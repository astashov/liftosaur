import { JSX, ReactNode } from "react";
import { Insets, StyleProp, ViewStyle } from "react-native";
import { FeedbackPressable } from "./primitives/feedbackPressable";
import { useTrackClick } from "../utils/clickTracking";

interface IButtonIconProps {
  name: string;
  onPress?: () => void;
  className?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  hitSlop?: number | Insets;
  accessibilityLabel?: string;
  disabled?: boolean;
  isSticky?: boolean;
  children?: ReactNode;
}

export function ButtonIcon(props: IButtonIconProps): JSX.Element {
  const trackClick = useTrackClick();
  const onPress = (): void => {
    trackClick(props.name, props.className);
    props.onPress?.();
  };
  return (
    <FeedbackPressable
      kind="icon"
      testID={props.testID ?? `nm-${props.name}`}
      className={`nm-${props.name} items-center justify-center ${props.className ?? ""}`}
      style={props.style}
      onPress={onPress}
      hitSlop={props.hitSlop}
      accessibilityLabel={props.accessibilityLabel ?? props.name}
      disabled={props.disabled}
      isSticky={props.isSticky}
    >
      {props.children}
    </FeedbackPressable>
  );
}
