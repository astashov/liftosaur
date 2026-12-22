import { JSX } from "react";
import { ButtonIcon } from "../buttonIcon";
import { Image, Pressable, View } from "react-native";
import { Text } from "../primitives/text";
import { IconClose } from "../icons/iconClose";
import { Tailwind_colors } from "../../utils/tailwindConfig";
import { ImagePreloader_uri } from "../../utils/imagePreloader";

interface IRecapBannerProps {
  year: number;
  onOpen: () => void;
  onDismiss: () => void;
}

export function RecapBanner(props: IRecapBannerProps): JSX.Element {
  const c = Tailwind_colors();
  return (
    <Pressable
      testID="recap-banner"
      onPress={props.onOpen}
      className="flex-row items-center py-3 pl-4 mx-4 mt-4 mb-4 overflow-hidden rounded-2xl"
      style={({ pressed }) => ({
        backgroundColor: c.purple[950],
        minHeight: 88,
        opacity: pressed ? 0.85 : 1,
        transform: [{ scale: pressed ? 0.97 : 1 }],
      })}
    >
      <View className="flex-1">
        <Text className="text-lg font-bold" style={{ color: c.white }}>
          Your {props.year} wrapped
        </Text>
        <Text className="text-sm" style={{ color: c.orange[300] }}>
          Your year in the gym. Tap to see it.
        </Text>
      </View>
      <Image
        source={{ uri: ImagePreloader_uri("/images/recap/flex.webp") }}
        className="-my-3"
        style={{ height: 88, aspectRatio: 2 / 3 }}
        resizeMode="cover"
      />
      <ButtonIcon
        name="recap-banner-dismiss"
        testID="recap-banner-dismiss"
        accessibilityLabel="Close"
        className="absolute p-2"
        style={{ top: 0, right: 0 }}
        onPress={props.onDismiss}
      >
        <IconClose size={16} color={c.white} />
      </ButtonIcon>
    </Pressable>
  );
}
