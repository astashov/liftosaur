import { JSX, useEffect, useMemo, useRef } from "react";
import { Animated, Easing, Pressable, StyleSheet, View } from "react-native";
import { Circle, ClipPath, Defs, G, Path, Polygon, Svg } from "../primitives/svg";
import { Text } from "../primitives/text";
import { Tailwind_colors } from "../../utils/tailwindConfig";
import { IRecapEggState, RecapEgg_confetti } from "../../models/recap/recapEgg";
import { SetCompleteHaptic_play } from "../../utils/setCompleteHaptic";
import { ImpactHaptic_play } from "../../utils/impactHaptic";

interface IRecapEggProps {
  title: string;
  prompt: string;
  state: IRecapEggState;
  onOpen: () => void;
  onOpened: () => void;
  width: number;
  height: number;
  topInset: number;
  bottomLift: number;
}

const EGG_PATH = "M0-270C150-270 210-40 210 60 210 190 120 270 0 270-120 270-210 190-210 60-210-40-150-270 0-270Z";
const ZIGZAG = "-215,10 -150,-30 -90,22 -30,-38 30,14 90,-32 150,12 215,-18";
const SPOTS: Array<[number, number, number]> = [
  [-80, -120, 34],
  [70, -40, 46],
  [-120, 110, 40],
  [90, 160, 30],
];
const OPEN_MS = 500;
const FLASH_MS = 450;
const BURST_MS = OPEN_MS * 0.6;
const CONFETTI_MS = 1600;
const FADE_MS = 500;
const RAY_COUNT = 12;
const RAYS_SPIN_MS = 18000;

function EggHalf(props: { half: "top" | "bottom"; size: number }): JSX.Element {
  const c = Tailwind_colors();
  const id = `egg-${props.half}`;
  const edge = props.half === "top" ? "215,-300 -215,-300" : "215,300 -215,300";
  return (
    <Svg width={props.size} height={(props.size * 580) / 460} viewBox="-230 -290 460 580">
      <Defs>
        <ClipPath id={id}>
          <Polygon points={`${ZIGZAG} ${edge}`} />
        </ClipPath>
      </Defs>
      <G clipPath={`url(#${id})`}>
        <Path d={EGG_PATH} fill={c.yellow[50]} stroke={c.darkgray[950]} strokeWidth={12} />
        {SPOTS.map(([x, y, r]) => (
          <Circle key={`${x}`} cx={x} cy={y} r={r} fill={c.purple[200]} />
        ))}
      </G>
    </Svg>
  );
}

export function RecapEgg(props: IRecapEggProps): JSX.Element | null {
  const c = Tailwind_colors();
  const size = Math.min(props.width * 0.55, 240);
  const open = useRef(new Animated.Value(0)).current;
  const spin = useRef(new Animated.Value(0)).current;
  const confetti = useMemo(() => RecapEgg_confetti(Math.round(props.width * 7)), [props.width]);
  const { state, onOpened } = props;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(spin, { toValue: 1, duration: RAYS_SPIN_MS, easing: Easing.linear, useNativeDriver: true })
    );
    loop.start();
    return () => loop.stop();
  }, [spin]);

  useEffect(() => {
    if (state !== "opening") {
      open.setValue(state === "open" ? 1 : 0);
      return undefined;
    }
    const animation = Animated.timing(open, {
      toValue: 1,
      duration: OPEN_MS + CONFETTI_MS,
      easing: Easing.linear,
      useNativeDriver: true,
    });
    animation.start(({ finished }) => finished && onOpened());
    SetCompleteHaptic_play();
    const burst = setTimeout(ImpactHaptic_play, BURST_MS);
    return () => {
      animation.stop();
      clearTimeout(burst);
    };
  }, [state, open, onOpened]);

  if (state === "open") {
    return null;
  }
  const total = OPEN_MS + CONFETTI_MS;
  const at = (ms: number): number => ms / total;
  const halves = open.interpolate({ inputRange: [0, at(OPEN_MS), 1], outputRange: [0, 1, 1], extrapolate: "clamp" });
  const flash = open.interpolate({
    inputRange: [0, at(BURST_MS), at(BURST_MS + FLASH_MS), 1],
    outputRange: [0, 1, 0, 0],
    extrapolate: "clamp",
  });
  const fade = open.interpolate({
    inputRange: [0, at(total - FADE_MS), 1],
    outputRange: [1, 1, 0],
    extrapolate: "clamp",
  });
  const fly = open.interpolate({ inputRange: [at(BURST_MS), 1], outputRange: [0, 1], extrapolate: "clamp" });
  const k = size / 460;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.darkgray[950], opacity: fade }]}>
      <Pressable
        testID="recap-egg"
        disabled={state !== "closed"}
        onPress={props.onOpen}
        className="items-center flex-1 px-6"
        style={{ paddingTop: props.topInset + 56 }}
      >
        <Text className="text-2xl font-bold text-center" style={{ color: c.white }}>
          {props.title}
        </Text>
        <Text className="mt-3 text-base text-center" style={{ color: c.white, maxWidth: 300 }}>
          {props.prompt}
        </Text>
        <View className="items-center justify-center flex-1 w-full" style={{ paddingBottom: 72 + props.bottomLift }}>
          <Animated.View
            pointerEvents="none"
            style={{
              position: "absolute",
              opacity: 0.18,
              transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] }) }],
            }}
          >
            <Svg width={props.height} height={props.height} viewBox="-100 -100 200 200">
              {Array.from({ length: RAY_COUNT }, (_, i) => {
                const a0 = (i * 2 * Math.PI) / RAY_COUNT;
                const a1 = a0 + Math.PI / RAY_COUNT;
                return (
                  <Polygon
                    key={i}
                    points={`0,0 ${141 * Math.cos(a0)},${141 * Math.sin(a0)} ${141 * Math.cos(a1)},${141 * Math.sin(a1)}`}
                    fill={c.orange[400]}
                  />
                );
              })}
            </Svg>
          </Animated.View>
          <View style={{ width: size, height: (size * 580) / 460 }}>
            <Animated.View
              style={{
                position: "absolute",
                transform: [
                  { translateX: halves.interpolate({ inputRange: [0, 1], outputRange: [0, -60 * k] }) },
                  { translateY: halves.interpolate({ inputRange: [0, 1], outputRange: [0, -260 * k] }) },
                  { rotate: halves.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "-50deg"] }) },
                ],
              }}
            >
              <EggHalf half="top" size={size} />
            </Animated.View>
            <Animated.View
              style={{
                position: "absolute",
                transform: [
                  { translateX: halves.interpolate({ inputRange: [0, 1], outputRange: [0, 40 * k] }) },
                  { translateY: halves.interpolate({ inputRange: [0, 1], outputRange: [0, 260 * k] }) },
                  { rotate: halves.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "30deg"] }) },
                ],
              }}
            >
              <EggHalf half="bottom" size={size} />
            </Animated.View>
            {confetti.map((p, i) => (
              <Animated.View
                key={i}
                pointerEvents="none"
                style={{
                  position: "absolute",
                  left: size / 2 - 4,
                  top: (size * 290) / 460 - 6,
                  width: 8,
                  height: 12,
                  borderRadius: 2,
                  backgroundColor: p.color,
                  opacity: fly.interpolate({ inputRange: [0, 0.01, 0.8, 1], outputRange: [0, 1, 1, 0] }),
                  transform: [
                    { translateX: fly.interpolate({ inputRange: [0, 1], outputRange: [0, p.dx] }) },
                    { translateY: fly.interpolate({ inputRange: [0, 1], outputRange: [0, p.dy] }) },
                    { rotate: fly.interpolate({ inputRange: [0, 1], outputRange: ["0deg", `${p.rotate}deg`] }) },
                  ],
                }}
              />
            ))}
          </View>
        </View>
      </Pressable>
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { backgroundColor: c.white, opacity: flash }]}
      />
    </Animated.View>
  );
}
