import type { ReactNode } from "react";
import type { AccessibilityRole, Insets, StyleProp, ViewStyle } from "react-native";

export interface IFeedbackPressableProps {
  kind: "scale" | "dim" | "card" | "icon" | "row";
  onPress?: () => void;
  disabled?: boolean;
  isBusy?: boolean;
  isSelected?: boolean;
  isSticky?: boolean;
  hitSlop?: number | Insets;
  className?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityLabel?: string;
  accessibilityRole?: AccessibilityRole;
  tabIndex?: 0 | -1;
  dataSet?: Record<string, string>;
  children?: ReactNode;
}
