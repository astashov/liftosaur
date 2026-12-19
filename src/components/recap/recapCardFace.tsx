import { ComponentType, JSX, Ref, useEffect, useMemo, useState } from "react";
import { Image, LayoutChangeEvent, StyleSheet, View } from "react-native";
import { Text } from "../primitives/text";
import { Tailwind_colors } from "../../utils/tailwindConfig";
import { RecapContentEnd } from "./recapShareMark";
import { RecapShareCrop_contentBottom } from "../../models/recap/recapShareCrop";
import { RecapEnter } from "./recapEnter";
import { RecapCountUp } from "./recapCountUp";
import {
  IRecapMotion,
  RecapMotion_count,
  RecapMotion_schedule,
  RecapMotion_stepOf,
} from "../../models/recap/recapMotion";
import { IRecapVideoProps } from "./recapVideoProps";
import { IRecapVideoMode, RecapPlayback_videoRewinds } from "../../models/recap/recapPlayback";
import { RecapAssets_artPath, RecapAssets_clipPath } from "../../models/recap/recapAssets";
import { IRecapCardView, RecapCardView_bigFont } from "../../models/recap/recapCardView";
import { RecapTextFit_tradingCardWidth, RecapTextFit_wrap } from "../../models/recap/recapTextFit";
import { RecapCalendarLayout_build } from "../../models/recap/recapCalendarLayout";
import { RecapPlates } from "./recapPlates";
import { RecapTradingCard } from "./recapTradingCard";
import { RecapTradingEnter } from "./recapTradingEnter";
import { RecapCalendarCanvas } from "./recapCalendarCanvas";
import { RecapCalendarDots } from "./recapCalendarDots";
import { RecapCalendarLabels } from "./recapCalendarLabels";
import { RecapWeekGrid } from "./recapWeekGrid";
import { RecapArtLabelView } from "./recapArtLabelView";
import { RecapStatTiles } from "./recapStatTiles";
import { RecapArtFrame } from "./recapArtFrame";
import { RecapYearDrop } from "./recapYearDrop";
import { RecapHourBars } from "./recapHourBars";
import { RecapProgramCards } from "./recapProgramCards";

export interface IRecapCardProps {
  view: IRecapCardView;
  width: number;
  height: number;
  topInset: number;
  bottomLift: number;
  Video?: ComponentType<IRecapVideoProps>;
  video: IRecapVideoMode;
  uriOf: (path: string) => string;
  still: boolean;
  motion: IRecapMotion;
  shotRef?: Ref<View>;
  sharing?: boolean;
}

export interface IRecapThemeColors {
  bg: string;
  fg: string;
  big: string;
}

const PADDING_X = 24;
const CALENDAR_GAP = 20;
const ART_BOTTOM = 72;
const PLATES_BOTTOM = 48;
const CAPTION_BOTTOM = 108;
const TRADING_ABOVE = 92;

export function RecapCardFace(
  props: IRecapCardProps & { colors: IRecapThemeColors; onContentBottom: (y: number) => void }
): JSX.Element {
  const { view, Video, motion, colors } = props;
  const steps = useMemo(() => RecapMotion_schedule(view), [view]);
  const count = useMemo(() => RecapMotion_count(view), [view]);
  const contentWidth = props.width - PADDING_X * 2;
  const calendar = useMemo(
    () =>
      view.calendar != null
        ? RecapCalendarLayout_build(view.calendar.year, view.calendar.dayCounts, contentWidth)
        : undefined,
    [view.calendar, contentWidth]
  );
  const [calendarY, setCalendarY] = useState<number | undefined>(undefined);
  const artPaddingTop = calendar != null ? 8 : 24;
  const [markerY, setMarkerY] = useState<number | undefined>(undefined);
  const [fillY, setFillY] = useState<number | undefined>(undefined);
  const [fillContentBottom, setFillContentBottom] = useState<number | undefined>(undefined);
  const [fillHeight, setFillHeight] = useState<number | undefined>(undefined);
  const [captionHeight, setCaptionHeight] = useState(0);
  const tradingBottom = (view.trading?.tierLine != null ? CAPTION_BOTTOM : ART_BOTTOM) + props.bottomLift;
  const onFillLayout = (e: LayoutChangeEvent): void => {
    setFillY(e.nativeEvent.layout.y);
    setFillHeight(e.nativeEvent.layout.height);
  };
  const onFillContentLayout = (e: LayoutChangeEvent): void =>
    setFillContentBottom(e.nativeEvent.layout.y + e.nativeEvent.layout.height);
  const { onContentBottom } = props;
  useEffect(() => {
    const bottom = RecapShareCrop_contentBottom(fillY, fillContentBottom, markerY);
    if (bottom != null) {
      onContentBottom(bottom);
    }
  }, [fillY, fillContentBottom, markerY, onContentBottom]);
  const bigStyle = { color: colors.big, ...RecapCardView_bigFont(view.big, contentWidth, view.bigMaxFont) };
  return (
    <View className="items-center flex-1 px-6" style={{ paddingTop: props.topInset + 56 }}>
      {calendar != null && calendarY != null && motion === "final" && (
        <RecapCalendarDots
          layout={calendar}
          motion={motion}
          width={props.width}
          height={props.height}
          originX={PADDING_X}
          originY={calendarY}
        />
      )}
      {calendar != null && calendarY != null && motion !== "final" && (
        <RecapCalendarCanvas
          layout={calendar}
          motion={motion}
          width={props.width}
          height={props.height}
          originX={PADDING_X}
          originY={calendarY}
        />
      )}
      <RecapEnter step={RecapMotion_stepOf(steps, "title")} motion={motion}>
        <Text className="text-2xl font-bold text-center" style={{ color: colors.fg }}>
          {RecapTextFit_wrap(view.title)}
        </Text>
      </RecapEnter>
      {view.yearDrop != null && <RecapYearDrop text={view.yearDrop} color={colors.big} motion={motion} />}
      {view.big !== "" &&
        (count != null ? (
          <RecapCountUp count={count} motion={motion} className="mt-3 font-bold text-center" style={bigStyle} />
        ) : (
          <RecapEnter step={RecapMotion_stepOf(steps, "big")} motion={motion}>
            <Text className="mt-3 font-bold text-center" style={bigStyle}>
              {view.big}
            </Text>
          </RecapEnter>
        ))}
      {view.after != null && (
        <RecapEnter step={RecapMotion_stepOf(steps, "after")} motion={motion}>
          <Text className="text-xl font-bold text-center" style={{ color: colors.fg }}>
            {RecapTextFit_wrap(view.after)}
          </Text>
        </RecapEnter>
      )}
      {view.chip != null && (
        <RecapEnter step={RecapMotion_stepOf(steps, "chip")} motion={motion}>
          <View className="px-4 py-1 mt-4 rounded-full" style={{ backgroundColor: Tailwind_colors().orange[400] }}>
            <Text className="text-sm font-bold text-center" style={{ color: Tailwind_colors().darkgray[950] }}>
              {view.chip}
            </Text>
          </View>
        </RecapEnter>
      )}
      {view.stats != null && (
        <RecapStatTiles
          stats={view.stats}
          motion={motion}
          valueColor={colors.big}
          labelColor={colors.fg}
          width={contentWidth}
        />
      )}
      {view.programs != null && (
        <RecapProgramCards
          cards={view.programs.cards}
          more={view.programs.more}
          motion={motion}
          moreColor={colors.fg}
          width={contentWidth}
        />
      )}
      {view.weekGrid != null && (
        <RecapWeekGrid grid={view.weekGrid} width={Math.min(contentWidth, 360)} motion={motion} />
      )}
      {view.hours != null && (
        <RecapHourBars
          heights={view.hours.heights}
          peak={view.hours.peak}
          color={colors.fg}
          peakColor={Tailwind_colors().orange[400]}
          motion={motion}
        />
      )}
      {view.sub != null && (
        <RecapEnter step={RecapMotion_stepOf(steps, "sub")} motion={motion}>
          <Text className="mt-4 text-base text-center" style={{ color: colors.fg, maxWidth: 320 }}>
            {RecapTextFit_wrap(view.sub)}
          </Text>
        </RecapEnter>
      )}
      {calendar != null && (
        <View
          style={{ width: calendar.width, height: calendar.height, marginTop: CALENDAR_GAP }}
          onLayout={(e) => setCalendarY(e.nativeEvent.layout.y)}
        >
          <RecapCalendarLabels layout={calendar} motion={motion} color={colors.fg} />
        </View>
      )}
      {view.flip != null && (
        <RecapEnter step={RecapMotion_stepOf(steps, "flipHint")} motion={motion}>
          <Text className="mt-2 text-xs text-center" style={{ color: colors.fg, opacity: props.still ? 0 : 1 }}>
            {view.flip.hint}
          </Text>
        </RecapEnter>
      )}
      {view.plates != null && (
        <View
          className="items-center justify-center flex-1 w-full"
          style={{ paddingBottom: PLATES_BOTTOM + props.bottomLift }}
          onLayout={onFillLayout}
        >
          <View onLayout={onFillContentLayout}>
            <RecapPlates plates={view.plates} width={Math.min(contentWidth, 360)} motion={motion} />
          </View>
        </View>
      )}
      {view.trading != null && (
        <View
          className="items-center justify-center flex-1 w-full"
          style={{ paddingBottom: tradingBottom }}
          onLayout={onFillLayout}
        >
          <View className="items-center" onLayout={onFillContentLayout}>
            <RecapTradingEnter motion={motion}>
              <RecapTradingCard
                view={view.trading}
                width={RecapTextFit_tradingCardWidth(
                  props.width,
                  (fillHeight ?? props.height - props.topInset - TRADING_ABOVE) - tradingBottom,
                  captionHeight
                )}
                artUri={props.uriOf(RecapAssets_artPath(view.trading.art))}
                still={props.still}
              />
            </RecapTradingEnter>
            {view.trading.tierLine != null && (
              <View className="pt-4" onLayout={(e) => setCaptionHeight(e.nativeEvent.layout.height)}>
                <Text className="text-sm font-bold text-center" style={{ color: colors.fg, maxWidth: 300 }}>
                  {RecapTextFit_wrap(view.trading.tierLine)}
                </Text>
              </View>
            )}
          </View>
        </View>
      )}
      {view.art != null && (
        <View
          className="flex-1 w-full"
          style={{ paddingTop: artPaddingTop, paddingBottom: ART_BOTTOM + props.bottomLift }}
          onLayout={onFillLayout}
        >
          <RecapEnter step={RecapMotion_stepOf(steps, "art")} motion={motion} className="flex-1 w-full" fill>
            <RecapArtFrame art={view.art} onContentBottom={(y) => setFillContentBottom(artPaddingTop + y)}>
              <Image
                source={{ uri: props.uriOf(RecapAssets_artPath(view.art)) }}
                style={{ width: "100%", height: "100%" }}
                resizeMode="contain"
              />
              {view.artLabel != null && <RecapArtLabelView label={view.artLabel} />}
              {Video != null && view.clip != null && props.video !== "none" && (
                <View
                  pointerEvents="none"
                  style={[StyleSheet.absoluteFill, { opacity: props.video === "hidden" ? 0 : 1 }]}
                >
                  <Video
                    uri={props.uriOf(RecapAssets_clipPath(view.clip.name))}
                    paused={props.video !== "playing"}
                    repeat={view.clip.repeat}
                    isMusic={false}
                    rewind={RecapPlayback_videoRewinds(props.video)}
                    style={StyleSheet.absoluteFill}
                  />
                </View>
              )}
            </RecapArtFrame>
          </RecapEnter>
        </View>
      )}
      <RecapContentEnd onBottom={setMarkerY} />
    </View>
  );
}
