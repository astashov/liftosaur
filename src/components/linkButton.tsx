import { JSX, ReactNode } from "react";
import { Text } from "./primitives/text";
import { FeedbackPressable } from "./primitives/feedbackPressable";
import { useTrackClick } from "../utils/clickTracking";

const LINK_HIT_SLOP = { top: 8, bottom: 8, left: 8, right: 8 };

interface IProps {
  name: string;
  onPress?: () => void;
  onClick?: () => void;
  className?: string;
  children?: ReactNode;
  testID?: string;
  disabled?: boolean;
}

function containsString(children: ReactNode): boolean {
  if (typeof children === "string" || typeof children === "number") {
    return true;
  }
  if (Array.isArray(children)) {
    return children.some((c) => typeof c === "string" || typeof c === "number");
  }
  return false;
}

export function LinkButton(props: IProps): JSX.Element {
  const { className, children } = props;
  const testID = props.testID || props.name;
  const isFontNormal = className?.includes("font-normal");
  const isNoUnderline = className?.includes("no-underline");
  const textCn = `text-text-link ${!isFontNormal ? "font-bold" : ""} ${!isNoUnderline ? "underline" : ""} ${className || ""}`;
  const accessibilityLabel = typeof children === "string" ? children : undefined;
  const trackClick = useTrackClick();
  const userOnPress = props.onPress || props.onClick;
  const onPress = (): void => {
    trackClick(props.name, props.className);
    userOnPress?.();
  };
  return (
    <FeedbackPressable
      kind="dim"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      testID={testID}
      disabled={props.disabled}
      hitSlop={LINK_HIT_SLOP}
    >
      {containsString(children) ? <Text className={textCn}>{children}</Text> : children}
    </FeedbackPressable>
  );
}
