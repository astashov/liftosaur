import { JSX, useCallback, useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { RecapShareMark } from "./recapShareMark";
import { RecapShareCrop_rect } from "../../models/recap/recapShareCrop";
import { RecapMotion_hintAtMs, RecapMotion_landings } from "../../models/recap/recapMotion";
import { Text } from "../primitives/text";
import { Tailwind_colors } from "../../utils/tailwindConfig";
import { IRecapTheme } from "../../models/recap/recapCardView";
import { IRecapEggState, RecapEgg_cardMotion, RecapEgg_initial, RecapEgg_onMotion } from "../../models/recap/recapEgg";
import { RecapLandingShake } from "./recapLandingShake";
import { RecapSwipeHint } from "./recapSwipeHint";
import { RecapEgg } from "./recapEgg";
import { RecapBars, RecapFlip } from "./recapFlip";
import { IRecapCardProps, IRecapThemeColors, RecapCardFace } from "./recapCardFace";

function themeColors(theme: IRecapTheme): IRecapThemeColors {
  const c = Tailwind_colors();
  switch (theme) {
    case "deep":
      return { bg: c.purple[950], fg: c.white, big: c.orange[400] };
    case "violet":
      return { bg: c.purple[500], fg: c.white, big: c.yellow[50] };
    case "violet7":
      return { bg: c.purple[700], fg: c.white, big: c.yellow[50] };
    case "dark":
      return { bg: c.darkgray[950], fg: c.white, big: c.orange[400] };
    case "gray":
      return { bg: c.darkgray[900], fg: c.white, big: c.orange[400] };
    case "paper":
      return { bg: c.yellow[50], fg: c.darkgray[950], big: c.purple[500] };
    case "lilac":
      return { bg: c.purple[200], fg: c.darkgray[950], big: c.purple[700] };
    case "pale":
      return { bg: c.purple[100], fg: c.darkgray[950], big: c.purple[500] };
    case "orange":
      return { bg: c.orange[400], fg: c.darkgray[950], big: c.purple[950] };
  }
}

export function RecapCard(props: IRecapCardProps): JSX.Element {
  const { view } = props;
  const colors = themeColors(view.theme);
  const [egg, setEgg] = useState<IRecapEggState>(RecapEgg_initial(props.motion));
  const [flipped, setFlipped] = useState(false);
  useEffect(() => {
    setEgg((current) => RecapEgg_onMotion(props.motion, current));
    if (props.motion === "rest") {
      setFlipped(false);
    }
  }, [props.motion]);
  const onEggOpen = useCallback(() => setEgg("opening"), []);
  const onEggOpened = useCallback(() => setEgg("open"), []);
  const motion = view.egg != null ? RecapEgg_cardMotion(props.motion, egg) : props.motion;

  const [frontBottom, setFrontBottom] = useState<number | undefined>(undefined);
  const [backBottom, setBackBottom] = useState<number | undefined>(undefined);
  const crop = RecapShareCrop_rect(
    props.height,
    props.topInset,
    props.sharing === true,
    flipped ? backBottom : frontBottom
  );
  const landings = useMemo(() => RecapMotion_landings(view), [view]);
  const face = <RecapCardFace {...props} motion={motion} colors={colors} onContentBottom={setFrontBottom} />;
  const front =
    landings.length > 0 ? (
      <RecapLandingShake landings={landings} motion={motion}>
        {face}
      </RecapLandingShake>
    ) : (
      face
    );
  return (
    <View
      collapsable={false}
      testID={`recap-card-${view.key}`}
      style={{ width: props.width, height: props.height, backgroundColor: colors.bg }}
    >
      <View
        ref={props.shotRef}
        collapsable={false}
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: crop.top,
          height: crop.height,
          overflow: "hidden",
          backgroundColor: colors.bg,
        }}
      >
        <View style={{ position: "absolute", left: 0, top: -crop.top, width: props.width, height: props.height }}>
          {view.flip != null ? (
            <RecapFlip
              flipped={flipped}
              onToggle={() => setFlipped(!flipped)}
              disabled={props.still}
              still={props.still}
              front={front}
              back={
                <View className="flex-1" style={{ backgroundColor: colors.bg }}>
                  <RecapBars
                    title={view.flip.title}
                    subtitle={view.flip.subtitle}
                    bars={view.flip.bars}
                    color={colors.fg}
                    accent={colors.big}
                    width={props.width}
                    topInset={props.topInset}
                    showHint={!props.still}
                    onContentBottom={setBackBottom}
                  />
                </View>
              }
            />
          ) : (
            front
          )}
        </View>
        {props.sharing === true && <RecapShareMark color={colors.fg} bottom={crop.markBottom} />}
      </View>
      {view.hint != null && !props.still && (
        <RecapSwipeHint
          text={view.hint}
          color={colors.fg}
          delayMs={RecapMotion_hintAtMs(view)}
          motion={motion}
          bottom={36 + props.bottomLift}
        />
      )}
      {view.debug != null && (
        <View
          pointerEvents="none"
          className="absolute px-3 py-1 rounded-lg"
          style={{
            left: 12,
            bottom: 40 + props.bottomLift,
            maxWidth: props.width - 110,
            zIndex: 10,
            backgroundColor: view.debug.passed ? Tailwind_colors().green[700] : Tailwind_colors().red[600],
          }}
        >
          <Text className="text-xs font-bold" style={{ color: Tailwind_colors().white }}>
            {view.debug.passed ? "PASS" : "FAIL"} · {view.debug.text}
          </Text>
        </View>
      )}
      {view.egg != null && (
        <RecapEgg
          title={view.egg.title}
          prompt={view.egg.prompt}
          state={egg}
          onOpen={onEggOpen}
          onOpened={onEggOpened}
          width={props.width}
          height={props.height}
          topInset={props.topInset}
          bottomLift={props.bottomLift}
        />
      )}
    </View>
  );
}
