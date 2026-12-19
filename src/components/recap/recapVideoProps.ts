import { StyleProp, ViewStyle } from "react-native";

export interface IRecapVideoProps {
  uri: string;
  paused: boolean;
  rewind: boolean;
  repeat: boolean;
  isMusic: boolean;
  style?: StyleProp<ViewStyle>;
}
