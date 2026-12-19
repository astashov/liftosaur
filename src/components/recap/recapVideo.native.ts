import { ComponentType } from "react";
import { UIManager } from "react-native";
import { IRecapVideoProps } from "./recapVideoProps";

// Store builds before the one that added react-native-video run this code through OTA without its native view.
export async function RecapVideo_load(): Promise<ComponentType<IRecapVideoProps> | undefined> {
  if (!UIManager.hasViewManagerConfig("RCTVideo")) {
    return undefined;
  }
  try {
    return (await import("./recapVideoPlayer.native")).RecapVideoPlayer;
  } catch {
    return undefined;
  }
}
