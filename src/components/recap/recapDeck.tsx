import { ComponentType, JSX, useEffect, useReducer, useRef, useState } from "react";
import { ButtonIcon } from "../buttonIcon";
import {
  ActivityIndicator,
  AppState,
  FlatList,
  Image,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaFrame, useSafeAreaInsets } from "react-native-safe-area-context";
import { RecapCard } from "./recapCard";
import { RecapVideo_load } from "./recapVideo";
import { IRecapVideoProps } from "./recapVideoProps";
import { IconClose } from "../icons/iconClose";
import { IconShare } from "../icons/iconShare";
import { IconSpeaker } from "../icons/iconSpeaker";
import { Tailwind_colors } from "../../utils/tailwindConfig";
import { ImageShareUtils } from "../../utils/imageshare";
import { TapHaptic_play } from "../../utils/tapHaptic";
import { ImagePreloader_uri } from "../../utils/imagePreloader";
import { RecapAssetStore_dir, RecapAssetStore_present } from "./recapAssetStore";
import { RecapAssets_artPath, RecapAssets_musicPath, RecapAssets_uri } from "../../models/recap/recapAssets";
import { RecapFrame_bottomLift, RecapFrame_size } from "../../models/recap/recapFrame";
import { RecapDefinition_2026 } from "../../models/recap/recapDefinition";
import { IRecapCardView, RecapCardView_artOf, RecapCardView_isLight } from "../../models/recap/recapCardView";
import {
  RecapPlayback_initial,
  RecapPlayback_isSharing,
  RecapPlayback_motion,
  RecapPlayback_musicPlaying,
  RecapPlayback_next,
  RecapPlayback_video,
} from "../../models/recap/recapPlayback";

interface IRecapDeckProps {
  views: IRecapCardView[];
  onClose: () => void;
  onPage: (index: number) => void;
  onShare: () => void;
}

export function RecapDeck(props: IRecapDeckProps): JSX.Element {
  const { width, height } = RecapFrame_size(Platform.OS === "web", useWindowDimensions(), useSafeAreaFrame());
  const insets = useSafeAreaInsets();
  const cardRefs = useRef<Map<number, View>>(new Map());
  const [playback, dispatchPlayback] = useReducer(RecapPlayback_next, undefined, RecapPlayback_initial);
  const [Video, setVideo] = useState<ComponentType<IRecapVideoProps> | undefined>(undefined);
  const [localFiles, setLocalFiles] = useState<ReadonlySet<string>>(new Set());
  const index = playback.activeIndex;
  const control = RecapCardView_isLight(props.views[index]?.theme ?? "deep")
    ? Tailwind_colors().darkgray[950]
    : Tailwind_colors().white;
  const localDir = RecapAssetStore_dir(RecapDefinition_2026);
  const uriOf = (path: string): string => RecapAssets_uri(path, localFiles, localDir, ImagePreloader_uri);

  useEffect(() => {
    RecapAssetStore_present(RecapDefinition_2026).then(setLocalFiles);
    RecapVideo_load().then((component) => setVideo(() => component));
    const subscription = AppState.addEventListener("change", (status) =>
      dispatchPlayback({ type: "app", active: status === "active" })
    );
    return () => subscription.remove();
  }, []);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>): void => {
    const next = Math.round(e.nativeEvent.contentOffset.y / height);
    if (next !== index) {
      dispatchPlayback({ type: "page", index: next });
      props.onPage(next);
    }
  };

  const share = async (): Promise<void> => {
    if (playback.sharing) {
      return;
    }
    props.onShare();
    dispatchPlayback({ type: "share", sharing: true });
    try {
      const art = RecapCardView_artOf(props.views[index]);
      if (art != null) {
        await Image.prefetch(uriOf(RecapAssets_artPath(art))).catch(() => false);
      }
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const ref = cardRefs.current.get(index);
      if (ref != null) {
        const url = await ImageShareUtils.generateImageDataUrl(ref);
        await new ImageShareUtils(url, `liftosaur-2026-${props.views[index].key}.png`).shareOrDownload();
      }
    } finally {
      dispatchPlayback({ type: "share", sharing: false });
    }
  };

  return (
    <View style={{ width, height }}>
      <FlatList
        data={props.views}
        keyExtractor={(v) => v.key}
        pagingEnabled
        scrollEnabled={!playback.sharing}
        showsVerticalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={32}
        getItemLayout={(_, i) => ({ length: height, offset: height * i, index: i })}
        windowSize={3}
        initialNumToRender={2}
        extraData={playback}
        renderItem={({ item, index: i }) => (
          <RecapCard
            shotRef={(r) => {
              if (r != null) {
                cardRefs.current.set(i, r);
              } else {
                cardRefs.current.delete(i);
              }
            }}
            view={item}
            width={width}
            height={height}
            topInset={insets.top}
            bottomLift={RecapFrame_bottomLift(insets.bottom)}
            Video={Video}
            video={RecapPlayback_video(playback, i, props.views.length)}
            uriOf={uriOf}
            still={playback.sharing || i !== index}
            sharing={RecapPlayback_isSharing(playback, i)}
            motion={RecapPlayback_motion(playback, i)}
          />
        )}
      />
      {Video != null && playback.musicOn && (
        <Video
          uri={uriOf(RecapAssets_musicPath)}
          paused={!RecapPlayback_musicPlaying(playback)}
          repeat={true}
          isMusic={true}
          rewind={false}
          style={{ width: 0, height: 0 }}
        />
      )}
      <View
        className="absolute flex-row gap-1 px-4"
        style={{ top: insets.top + 8, left: 0, right: 0 }}
        pointerEvents="none"
      >
        {props.views.map((v, i) => (
          <View
            key={v.key}
            className="flex-1 rounded-full"
            style={{ height: 3, backgroundColor: control, opacity: i <= index ? 0.9 : 0.3 }}
          />
        ))}
      </View>
      {Video != null && (
        <ButtonIcon
          name="recap-music"
          testID="recap-music"
          accessibilityLabel="Sound"
          className="absolute p-2"
          style={{ top: insets.top + 16, left: 12, opacity: playback.musicOn ? 1 : 0.4 }}
          onPress={() => dispatchPlayback({ type: "toggleMusic" })}
        >
          <IconSpeaker color={control} />
        </ButtonIcon>
      )}
      <ButtonIcon
        name="recap-close"
        testID="recap-close"
        accessibilityLabel="Close"
        className="absolute p-2"
        style={{ top: insets.top + 16, right: 12 }}
        onPress={props.onClose}
      >
        <IconClose color={control} />
      </ButtonIcon>
      {props.views[index]?.noShare !== true && (
        <Pressable
          testID="recap-share"
          className="absolute p-3 rounded-full"
          style={({ pressed }) => ({
            bottom: insets.bottom + 20,
            right: 20,
            backgroundColor: `${control}${pressed ? "4D" : "26"}`,
            transform: [{ scale: pressed ? 0.88 : 1 }],
          })}
          onPressIn={TapHaptic_play}
          onPress={share}
          disabled={playback.sharing}
        >
          <View className="items-center justify-center" style={{ width: 24, height: 24 }}>
            {playback.sharing ? <ActivityIndicator size="small" color={control} /> : <IconShare color={control} />}
          </View>
        </Pressable>
      )}
    </View>
  );
}
