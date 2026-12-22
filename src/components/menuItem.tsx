import type { JSX, ReactNode } from "react";
import { View } from "react-native";
import { Text } from "./primitives/text";
import { IconArrowRight } from "./icons/iconArrowRight";
import { IconHandle } from "./icons/iconHandle";
import { StringUtils_dashcase } from "../utils/string";
import { FeedbackPressable } from "./primitives/feedbackPressable";
import { PressNudge } from "./primitives/pressNudge";

interface IMenuItemProps {
  prefix?: ReactNode;
  name: string;
  isBorderless?: boolean;
  value?: string | JSX.Element;
  expandName?: boolean;
  expandValue?: boolean;
  addons?: ReactNode;
  shouldShowRightArrow?: boolean;
  // Wraps the handle in a drag gesture (e.g. DraggableList2's render-prop); works on web and native.
  dragHandle?: (children: ReactNode) => JSX.Element;
  onClick?: () => void;
}

export function MenuItemWrapper(props: {
  name: string;
  children: ReactNode;
  isBorderless?: boolean;
  onClick?: () => void;
}): JSX.Element {
  const testId = `menu-item-${StringUtils_dashcase(props.name)}`;
  const inner = <View className={!props.isBorderless ? "border-b border-border-neutral" : ""}>{props.children}</View>;
  if (props.onClick) {
    return (
      <FeedbackPressable kind="row" testID={testId} className="w-full" onPress={props.onClick}>
        {inner}
      </FeedbackPressable>
    );
  }
  return (
    <View testID={testId} data-testid={testId} className="w-full">
      {inner}
    </View>
  );
}

export function MenuItem(props: IMenuItemProps): JSX.Element {
  const valueNode =
    typeof props.value === "string" ? <Text className="text-right text-text-link">{props.value}</Text> : props.value;

  const dragHandle = props.dragHandle
    ? props.dragHandle(
        <View className="p-2">
          <IconHandle />
        </View>
      )
    : null;

  return (
    <MenuItemWrapper name={props.name} onClick={props.onClick} isBorderless={props.isBorderless}>
      <View className="flex-row items-center">
        {dragHandle}
        {props.prefix != null && <View className="flex-row items-center justify-center">{props.prefix}</View>}
        <View className="flex-row items-center gap-2 flex-1">
          <View className={`py-3 ${props.expandValue ? undefined : "flex-1"}`}>
            <View className="flex-row items-center">
              <Text className="text-base text-text-primary">{props.name}</Text>
            </View>
            {props.addons != null && <View className="pt-1">{props.addons}</View>}
          </View>
          <View className={`${props.expandName ? "" : "flex-1"} items-end`}>{valueNode}</View>
        </View>
        {props.shouldShowRightArrow && (
          <View className="flex-row items-center py-2 pl-2">
            <PressNudge>
              <IconArrowRight />
            </PressNudge>
          </View>
        )}
      </View>
    </MenuItemWrapper>
  );
}
