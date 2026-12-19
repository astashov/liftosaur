import { JSX } from "react";
import { Image, Platform, View } from "react-native";
import { Text } from "../primitives/text";
import { SvgXml } from "../primitives/svg";
import { BundledImages_svgXml } from "../../utils/bundledImages";

const LOGO = "/images/logo.svg";
const LOGO_SIZE = 28;

export function RecapContentEnd(props: { onBottom?: (y: number) => void }): JSX.Element {
  return (
    <View style={{ height: 0, alignSelf: "stretch" }} onLayout={(e) => props.onBottom?.(e.nativeEvent.layout.y)} />
  );
}

export function RecapShareMark(props: { color: string; bottom: number }): JSX.Element {
  return (
    <View
      pointerEvents="none"
      className="absolute flex-row items-center gap-2"
      style={{ right: 20, bottom: props.bottom }}
    >
      {Platform.OS === "web" ? (
        <Image source={{ uri: LOGO }} style={{ width: LOGO_SIZE, height: LOGO_SIZE }} resizeMode="contain" />
      ) : (
        <SvgXml xml={BundledImages_svgXml(LOGO) ?? ""} width={LOGO_SIZE} height={LOGO_SIZE} />
      )}
      <Text className="text-base font-bold" style={{ color: props.color }}>
        Liftosaur
      </Text>
    </View>
  );
}
