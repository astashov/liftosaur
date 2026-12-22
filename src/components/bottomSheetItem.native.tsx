import type { JSX } from "react";
import { View } from "react-native";
import { Text } from "./primitives/text";
import { FeedbackPressable } from "./primitives/feedbackPressable";

interface IProps {
  title: string;
  name: string;
  icon?: JSX.Element;
  isFirst?: boolean;
  description?: string | JSX.Element;
  className?: string;
  onClick: () => void;
}

export function BottomSheetItem(props: IProps): JSX.Element {
  return (
    <FeedbackPressable
      kind="dim"
      testID={`bottom-sheet-${props.name}`}
      accessibilityLabel={props.title}
      className={`${!props.isFirst ? "mt-4 border-t border-border-neutral" : ""} ${props.className ?? ""}`}
      onPress={props.onClick}
    >
      <View className={`flex-row items-center ${!props.isFirst ? "pt-4" : ""}`}>
        {props.icon && <View>{props.icon}</View>}
        <Text className="flex-1 pl-3 text-base">{props.title}</Text>
      </View>
      {props.description ? (
        typeof props.description === "string" ? (
          <Text className="pt-2 text-xs text-text-secondary">{props.description}</Text>
        ) : (
          <View className="pt-2">{props.description}</View>
        )
      ) : null}
    </FeedbackPressable>
  );
}
