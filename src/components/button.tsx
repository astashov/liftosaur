import { JSX, ReactNode } from "react";
import { View } from "react-native";
import { IconSpinner } from "./icons/iconSpinner";
import { FeedbackPressable } from "./primitives/feedbackPressable";
import { Tailwind_colors } from "../utils/tailwindConfig";
import { Text } from "./primitives/text";
import { useTrackClick } from "../utils/clickTracking";

function containsString(children: ReactNode): boolean {
  if (typeof children === "string" || typeof children === "number") {
    return true;
  }
  if (Array.isArray(children)) {
    return children.some((c) => typeof c === "string" || typeof c === "number");
  }
  return false;
}

interface IProps {
  buttonSize?: "xs" | "sm" | "md" | "lg" | "lg2";
  kind: "orange" | "purple" | "grayv2" | "red" | "transparent-purple" | "lightpurple" | "lightgrayv3";
  name: string;
  onPress?: () => void;
  onClick?: () => void;
  disabled?: boolean;
  isLoading?: boolean;
  isSticky?: boolean;
  className?: string;
  children?: ReactNode;
  testID?: string;
  type?: string;
  title?: string;
  style?: Record<string, unknown>;
  tabIndex?: number;
}

export function Button(props: IProps): JSX.Element {
  const { children, buttonSize, kind, disabled } = props;
  const testID = props.testID || props.name;

  // extract classname text size
  const textSize = props.className
    ? props.className.includes("text-xs")
      ? "text-xs"
      : props.className.includes("text-sm")
        ? "text-sm"
        : props.className.includes("text-lg")
          ? "text-lg"
          : props.className.includes("text-base")
            ? "text-base"
            : undefined
    : undefined;

  let containerCn = "rounded-lg items-center justify-center";
  let textCn = "text-center ";
  if (!textSize) {
    textCn += "text-xs ";
  } else {
    textCn += textSize + " ";
  }

  const isWhiteText = disabled || kind === "purple" || kind === "grayv2" || kind === "red";
  const spinnerColor = isWhiteText ? Tailwind_colors().white : undefined;
  if (disabled) {
    containerCn += " bg-background-darkgray opacity-50";
    textCn += " text-text-alwayswhite";
  } else if (kind === "purple") {
    containerCn += " bg-button-primarybackground";
    textCn += " text-text-alwayswhite";
  } else if (kind === "grayv2") {
    containerCn += " bg-background-darkgray";
    textCn += " text-text-alwayswhite";
  } else if (kind === "red") {
    containerCn += " bg-background-darkred";
    textCn += " text-text-alwayswhite";
  } else if (kind === "transparent-purple") {
    containerCn += " bg-transparent";
    textCn += " text-text-purple";
  } else if (kind === "lightpurple") {
    containerCn += " bg-background-purpledark";
    textCn += " text-text-link";
  } else if (kind === "lightgrayv3") {
    containerCn += " bg-background-subtle border border-background-subtle";
    textCn += " text-text-link";
  } else {
    containerCn += " bg-button-orangebackground";
    textCn += " text-text-primaryinverse";
  }

  if (buttonSize === "sm") {
    containerCn += " px-2 py-1";
    textCn += " font-semibold";
  } else if (buttonSize === "xs") {
    containerCn += " px-1 py-0";
    textCn += " font-normal";
  } else if (buttonSize === "md") {
    containerCn += " px-4 py-2";
    textCn += " font-semibold";
  } else if (buttonSize === "lg2") {
    containerCn += " px-2 py-3";
    textCn += " font-semibold";
  } else {
    containerCn += " px-8 py-3";
    textCn += " font-semibold";
  }

  if (props.className) {
    containerCn += ` ${props.className}`;
  }
  containerCn += ` nm-${props.name}`;

  const accessibilityLabel = typeof children === "string" ? children : undefined;
  const trackClick = useTrackClick();
  const userOnPress = props.onPress || props.onClick;
  const onPress = (): void => {
    trackClick(props.name, props.className);
    userOnPress?.();
  };
  const label = containsString(children) ? <Text className={textCn}>{children}</Text> : children;
  return (
    <FeedbackPressable
      kind="scale"
      accessibilityLabel={accessibilityLabel}
      className={containerCn}
      onPress={onPress}
      disabled={disabled}
      isBusy={props.isLoading}
      isSticky={props.isSticky}
      testID={testID}
    >
      {props.isLoading ? (
        <View>
          <View style={{ opacity: 0 }}>{label}</View>
          <View className="absolute inset-0 items-center justify-center">
            <IconSpinner width={14} height={14} color={spinnerColor} />
          </View>
        </View>
      ) : (
        label
      )}
    </FeedbackPressable>
  );
}
