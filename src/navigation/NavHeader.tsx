import { JSX, ReactNode } from "react";
import { Animated, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { NavbarView } from "../components/navbar";
import { useTrackedState, useTrackedDispatch, untrack } from "./TrackedStateContext";
import { buildNavCommon } from "./utils";
import type { ITourId } from "../models/state";
import type { IHelpKey } from "../components/help/helpRegistry";
import { Elevation_shadow } from "../utils/elevation";
import { Tailwind_isDark } from "../utils/tailwindConfig";

export interface INavHeaderOptions {
  navTitle?: ReactNode;
  navSubtitle?: ReactNode;
  navRightButtons?: JSX.Element[];
  navOnBack?: () => boolean;
  navOnTitleClick?: () => void;
  navHelpTourId?: ITourId;
  navHelpKey?: IHelpKey;
  navHidden?: boolean;
  navIsScrolled?: boolean;
  navScrollY?: Animated.Value;
}

interface IHeaderProps {
  options: object;
  back?: { title: string | undefined } | undefined;
}

const SHADOW_FULL_AT_SCROLL_Y = 12;

function shadowOpacity(options: INavHeaderOptions): Animated.AnimatedInterpolation<number> | number {
  if (options.navScrollY != null) {
    return options.navScrollY.interpolate({
      inputRange: [0, SHADOW_FULL_AT_SCROLL_Y],
      outputRange: [0, 1],
      extrapolate: "clamp",
    });
  }
  return options.navIsScrolled ? 1 : 0;
}

export function NavHeader(props: IHeaderProps): JSX.Element | null {
  const options = props.options as INavHeaderOptions;
  const state = useTrackedState();
  const dispatch = useTrackedDispatch();
  // buildNavCommon reads many state slices via the proxy → header re-renders only when
  // those specific slices change. untrack at the boundary so downstream NavbarView
  // doesn't receive a proxy object.
  const navCommon = untrack(buildNavCommon(state));
  const insets = useSafeAreaInsets();
  if (options.navHidden) {
    return null;
  }
  return (
    <View style={{ zIndex: 1 }}>
      <Animated.View
        pointerEvents="none"
        className="absolute inset-0 bg-background-default"
        style={{ opacity: shadowOpacity(options), boxShadow: Elevation_shadow(1, "down", Tailwind_isDark()) }}
      />
      <View className="bg-background-default" style={{ paddingTop: insets.top }}>
        <NavbarView
          isStatic
          showBack={!!props.back}
          dispatch={dispatch}
          navCommon={navCommon}
          title={options.navTitle ?? ""}
          subtitle={options.navSubtitle}
          rightButtons={options.navRightButtons}
          onBack={options.navOnBack}
          onTitleClick={options.navOnTitleClick}
          helpTourId={options.navHelpTourId}
          helpKey={options.navHelpKey}
        />
      </View>
    </View>
  );
}
