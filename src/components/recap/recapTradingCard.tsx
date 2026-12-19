import { JSX, ReactNode, useEffect, useRef, useState } from "react";
import { Animated, Easing, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { RecapLinearGradient, RecapRadialGradient } from "./recapGradients";
import { Tailwind_colors } from "../../utils/tailwindConfig";
import { IRecapTradingView } from "../../models/recap/recapCardView";
import { IRecapRarity } from "../../models/recap/recapTypes";

interface IRecapTradingCardProps {
  view: IRecapTradingView;
  width: number;
  artUri: string;
  still: boolean;
}

interface ITierPalette {
  frame: string[];
  inner: string[];
  glow: string;
  window: string[];
  windowBorder: string;
  accent: string;
  label: string;
  strip: string[];
  gem: string;
  back: string[];
  backBorder: string;
}

const SPARKLES: Array<[number, number, number]> = [
  [8, 14, 0],
  [82, 9, 700],
  [70, 38, 1400],
  [14, 52, 400],
  [88, 62, 1900],
  [46, 88, 1100],
];

function paletteOf(rarity: IRecapRarity): ITierPalette {
  const c = Tailwind_colors();
  switch (rarity) {
    case "legendary":
      return {
        frame: [c.yellow[300], c.yellow[700], c.yellow[100], c.yellow[600], c.yellow[300]],
        inner: [c.yellowgray[900], c.darkgray[950]],
        glow: c.yellow[800],
        window: [c.white, c.yellow[100], c.yellow[200]],
        windowBorder: c.yellow[300],
        accent: c.yellow[300],
        label: c.yellow[400],
        strip: [c.yellow[100], c.yellow[300]],
        gem: c.yellow[500],
        back: [c.yellowgray[950], c.yellow[900]],
        backBorder: c.yellow[500],
      };
    case "rare":
      return {
        frame: [c.lightgray[100], c.white, c.lightgray[300], c.lightgray[50], c.lightgray[500], c.white],
        inner: [c.purple[500], c.purple[800], c.purple[950]],
        glow: c.purple[400],
        window: [c.white, c.purple[200], c.purple[300]],
        windowBorder: c.lightgray[100],
        accent: c.white,
        label: c.orange[300],
        strip: [c.yellow[50], c.yellow[200]],
        gem: c.blue[400],
        back: [c.blue[950], c.blue[800]],
        backBorder: c.lightgray[200],
      };
    case "standard":
      return {
        frame: [c.orange[300], c.yellow[50], c.orange[400], c.yellow[200], c.orange[500], c.yellow[50]],
        inner: [c.purple[500], c.purple[800], c.purple[950]],
        glow: c.purple[400],
        window: [c.white, c.purple[200], c.purple[300]],
        windowBorder: c.yellow[200],
        accent: c.white,
        label: c.orange[300],
        strip: [c.yellow[50], c.yellow[200]],
        gem: c.orange[400],
        back: [c.purple[950], c.purple[800]],
        backBorder: c.orange[300],
      };
  }
}

function Sparkle(props: { x: number; y: number; delay: number; size: number; still: boolean }): JSX.Element {
  const t = useRef(new Animated.Value(props.still ? 1 : 0)).current;
  useEffect(() => {
    if (props.still) {
      t.setValue(1);
      return undefined;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(props.delay),
        Animated.timing(t, { toValue: 1, duration: 1200, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(t, { toValue: 0, duration: 1200, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [props.still]);
  return (
    <Animated.Text
      allowFontScaling={false}
      style={{
        position: "absolute",
        left: `${props.x}%`,
        top: `${props.y}%`,
        fontSize: props.size,
        color: Tailwind_colors().white,
        opacity: t,
        transform: [{ scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }],
        zIndex: 4,
      }}
    >
      ✦
    </Animated.Text>
  );
}

export function RecapTradingCard(props: IRecapTradingCardProps): JSX.Element {
  const { view, width, still } = props;
  const u = width / 100;
  const height = (width * 88) / 63;
  const c = Tailwind_colors();
  const p = paletteOf(view.rarity);
  const ink = c.darkgray[950];
  const divider = `${c.white}2E`;
  const [flipped, setFlipped] = useState(false);
  const flip = useRef(new Animated.Value(0)).current;
  const idle = useRef(new Animated.Value(0)).current;
  const shiny = view.rarity !== "standard";

  useEffect(() => {
    if (still) {
      flip.stopAnimation();
      flip.setValue(flipped ? 1 : 0);
      return;
    }
    Animated.spring(flip, {
      toValue: flipped ? 1 : 0,
      friction: 7,
      tension: 40,
      useNativeDriver: true,
    }).start();
  }, [flipped, still]);

  useEffect(() => {
    if (still) {
      idle.setValue(0.5);
      return undefined;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(idle, { toValue: 1, duration: 3000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(idle, { toValue: 0, duration: 3000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [still]);

  const tilt = [
    { perspective: 1100 },
    { rotateX: idle.interpolate({ inputRange: [0, 0.5, 1], outputRange: ["4deg", "-3deg", "4deg"] }) },
    { rotateY: idle.interpolate({ inputRange: [0, 1], outputRange: ["-10deg", "10deg"] }) },
  ];
  const frontSpin = flip.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "180deg"] });
  const backSpin = flip.interpolate({ inputRange: [0, 1], outputRange: ["-180deg", "0deg"] });
  const face = {
    position: "absolute" as const,
    top: 0,
    left: 0,
    width,
    height,
    borderRadius: 4.8 * u,
    overflow: "hidden" as const,
    backfaceVisibility: "hidden" as const,
  };
  const text = (size: number, color: string, extra?: object): object => ({
    fontFamily: "Poppins-Bold",
    fontSize: size * u,
    lineHeight: size * u * (size < 4 ? 1.25 : 1.1),
    color,
    ...extra,
  });
  const body = (node: ReactNode, size: number, color: string, extra?: object): JSX.Element => (
    <Text allowFontScaling={false} style={text(size, color, extra)}>
      {node}
    </Text>
  );

  return (
    <View className="items-center">
      <Pressable testID="recap-trading-card" onPress={() => setFlipped(!flipped)} disabled={still}>
        <Animated.View style={{ width, height, transform: still ? [] : tilt }}>
          {!(still && flipped) && (
            <Animated.View
              style={[face, { padding: 2.8 * u, transform: [{ perspective: 1100 }, { rotateY: frontSpin }] }]}
            >
              <RecapLinearGradient id={`tc-frame-${view.rarity}`} colors={p.frame} />
              <View
                style={{
                  flex: 1,
                  borderRadius: 2.8 * u,
                  overflow: "hidden",
                  padding: 3 * u,
                  paddingTop: 2.4 * u,
                  paddingBottom: 1.8 * u,
                }}
              >
                <RecapLinearGradient id={`tc-inner-${view.rarity}`} colors={p.inner} angle="vertical" />
                <RecapRadialGradient
                  id={`tc-glow-${view.rarity}`}
                  colors={[p.glow, p.inner[0]]}
                  cy="0%"
                  r="60%"
                  opacity={0}
                />
                <View className="flex-row items-center" style={{ gap: 2 * u }}>
                  {body(view.name, 6.6, p.accent, { letterSpacing: -0.1 * u, flexShrink: 1 })}
                  <View className="flex-row items-baseline" style={{ marginLeft: "auto" }}>
                    {body("LV", 3, p.label, { marginRight: 0.6 * u })}
                    {body(String(view.level), 6.6, p.accent)}
                  </View>
                </View>
                <View
                  style={{
                    flex: 1,
                    marginTop: 1.8 * u,
                    borderRadius: 1.6 * u,
                    borderWidth: 1 * u,
                    borderColor: p.windowBorder,
                    overflow: "hidden",
                  }}
                >
                  <RecapRadialGradient id={`tc-win-${view.rarity}`} colors={p.window} cy="78%" r="80%" />
                  {shiny && (
                    <View style={[StyleSheet.absoluteFill, { opacity: 0.35 }]}>
                      <RecapLinearGradient
                        id={`tc-holo-${view.rarity}`}
                        colors={[c.red[400], c.yellow[300], c.green[300], c.blue[300], c.purple[400]]}
                      />
                    </View>
                  )}
                  <Image
                    source={{ uri: props.artUri }}
                    resizeMode="contain"
                    style={{ position: "absolute", left: "-25%", right: "-25%", bottom: "-24%", height: "150%" }}
                  />
                  {view.rarity === "legendary" && (
                    <View
                      style={{
                        position: "absolute",
                        top: 5 * u,
                        right: -11 * u,
                        transform: [{ rotate: "36deg" }],
                        backgroundColor: c.yellow[300],
                        paddingVertical: 1.3 * u,
                        paddingHorizontal: 12 * u,
                      }}
                    >
                      {body("LEGENDARY", 2.8, c.yellowgray[950], { letterSpacing: 0.6 * u })}
                    </View>
                  )}
                </View>
                <View
                  className="flex-row items-center justify-between"
                  style={{
                    marginTop: 2.2 * u,
                    borderRadius: 1.4 * u,
                    paddingVertical: 1 * u,
                    paddingHorizontal: 2.4 * u,
                    overflow: "hidden",
                  }}
                >
                  <RecapLinearGradient id={`tc-strip-${view.rarity}`} colors={p.strip} angle="horizontal" />
                  {body(view.workouts, 3.5, ink, { fontFamily: "Poppins-Bold" })}
                  <View className="flex-row items-center" style={{ gap: 1.4 * u }}>
                    {body(view.set, 2.8, ink, { letterSpacing: 0.2 * u })}
                    <View
                      style={{
                        width: 3.2 * u,
                        height: 3.2 * u,
                        transform: [{ rotate: "45deg" }],
                        backgroundColor: p.gem,
                        borderWidth: 0.4 * u,
                        borderColor: ink,
                      }}
                    />
                  </View>
                </View>
                <View style={{ marginTop: 1.4 * u }}>
                  {view.moves.map((move) => (
                    <View
                      key={move.name}
                      className="flex-row items-center"
                      style={{
                        gap: 2.2 * u,
                        paddingVertical: 1.5 * u,
                        paddingHorizontal: 0.6 * u,
                        borderBottomWidth: 0.3 * u,
                        borderBottomColor: divider,
                      }}
                    >
                      <View className="flex-row" style={{ gap: 0.8 * u }}>
                        {Array.from({ length: move.cost }, (_, i) => (
                          <View
                            key={i}
                            style={{
                              width: 4.2 * u,
                              height: 4.2 * u,
                              borderRadius: 2.1 * u,
                              backgroundColor: view.rarity === "legendary" ? c.yellow[300] : c.orange[400],
                              borderWidth: 0.5 * u,
                              borderColor: ink,
                            }}
                          />
                        ))}
                      </View>
                      <View className="flex-1">
                        {body(move.name, 4.6, c.white)}
                        {body(move.what, 2.8, c.white, { fontFamily: "Poppins-SemiBold", opacity: 0.75 })}
                      </View>
                      {body(move.value, 7.2, p.accent, { letterSpacing: -0.2 * u })}
                    </View>
                  ))}
                </View>
                {body(view.line, 3.3, c.white, {
                  fontFamily: "Poppins-SemiBoldItalic",
                  textAlign: "center",
                  marginTop: 1.6 * u,
                  opacity: 0.92,
                })}
                <View
                  className="flex-row justify-around"
                  style={{ marginTop: 1.6 * u, paddingTop: 1.4 * u, borderTopWidth: 0.3 * u, borderTopColor: divider }}
                >
                  {view.stats.map((stat) => (
                    <View key={stat.label} className="items-center">
                      {body(stat.value, 4.4, p.accent)}
                      {body(stat.label.toUpperCase(), 2.3, c.white, {
                        fontFamily: "Poppins-Bold",
                        opacity: 0.7,
                        letterSpacing: 0.2 * u,
                      })}
                    </View>
                  ))}
                </View>
                <View className="flex-row justify-between" style={{ marginTop: 1.4 * u }}>
                  {view.footer.map((f) => (
                    <View key={f}>{body(f, 2.3, c.white, { fontFamily: "Poppins-SemiBold", opacity: 0.7 })}</View>
                  ))}
                </View>
              </View>
              {shiny &&
                SPARKLES.map(([x, y, d]) => (
                  <Sparkle key={`${x}-${y}`} x={x} y={y} delay={d} size={4.5 * u} still={still} />
                ))}
            </Animated.View>
          )}
          {(!still || flipped) && (
            <Animated.View
              style={[
                face,
                {
                  borderWidth: 2.8 * u,
                  borderColor: p.backBorder,
                  alignItems: "center",
                  justifyContent: "center",
                  transform: [{ perspective: 1100 }, { rotateY: backSpin }],
                },
              ]}
            >
              <RecapRadialGradient id={`tc-back-${view.rarity}`} colors={p.back} cy="50%" r="70%" />
              {body("Liftosaur", 9, view.rarity === "legendary" ? c.yellow[300] : c.white, {
                letterSpacing: -0.3 * u,
              })}
              {body(view.series, 3, p.label, { letterSpacing: 1 * u, marginTop: 2 * u })}
            </Animated.View>
          )}
        </Animated.View>
      </Pressable>
    </View>
  );
}
