import { JSX, ReactNode } from "react";
import { View } from "react-native";

export function PressNudge(props: { children?: ReactNode }): JSX.Element {
  return <View>{props.children}</View>;
}
