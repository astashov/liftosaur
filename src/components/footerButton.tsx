import type { JSX } from "react";
import { View } from "react-native";
import { FeedbackPressable } from "./primitives/feedbackPressable";
import { Text } from "./primitives/text";
import { ITab } from "../models/screen";
import { StringUtils_dashcase } from "../utils/string";

export interface IProps {
  name: ITab;
  icon: (isActive: boolean) => JSX.Element;
  currentTab: ITab;
  hasDot?: boolean;
  text: string;
  onClick?: () => void;
  isActive?: boolean;
}

export function FooterButton(props: IProps): JSX.Element {
  const isActive = props.name === props.currentTab;
  const dataCy = `footer-${StringUtils_dashcase(props.text)}`;
  return (
    <FeedbackPressable
      kind="icon"
      className="items-center flex-1 px-0.5"
      testID={dataCy}
      accessibilityRole="tab"
      isSelected={isActive}
      accessibilityLabel={props.text}
      onPress={isActive ? undefined : props.onClick}
    >
      <View className="relative flex-row items-center justify-center w-scaled-6 h-scaled-6">
        {props.icon(isActive)}
        {props.hasDot && (
          <View className="absolute w-2 h-2 rounded-full bg-background-error" style={{ top: -1, right: -1 }} />
        )}
      </View>
      <Text numberOfLines={1} className={`pt-1 text-2xs ${isActive ? "text-text-purple" : "text-text-secondary"}`}>
        {props.text}
      </Text>
    </FeedbackPressable>
  );
}
