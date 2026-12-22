import { JSX, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useAppState } from "../StateContext";
import { Text } from "../../components/primitives/text";
import { RecapDeck } from "../../components/recap/recapDeck";
import { Tailwind_colors } from "../../utils/tailwindConfig";
import { IndexedDBUtils_get, IndexedDBUtils_set } from "../../utils/indexeddb";
import { Exercise_get } from "../../models/exercise";
import { Weight_build, Weight_getOneRepMax } from "../../models/weight";
import { Rm1Formula_fromSettings } from "../../models/rm1Formula";
import { RecapDefinition_2026 } from "../../models/recap/recapDefinition";
import { RecapCalendar_local } from "../../models/recap/recapCalendar";
import { RecapMuscleGroups_of } from "../../models/recap/recapMuscleGroups";
import { RecapSnapshot_key } from "../../models/recap/recapSnapshot";
import { RecapLoad_cards, IRecapLoadResult } from "../../models/recap/recapLoad";
import { RecapCardView_deck } from "../../models/recap/recapCardView";
import { Thunk_postevent } from "../../ducks/thunks";
import { useReportSheetHeight } from "../ActiveSheetHeightContext";

export function NavModalYearRecap(): JSX.Element {
  const { state, dispatch } = useAppState();
  const navigation = useNavigation();
  const settings = state.storage.settings;
  const [result, setResult] = useState<IRecapLoadResult | undefined>(undefined);
  const definition = RecapDefinition_2026;
  useReportSheetHeight(true);

  useEffect(() => {
    dispatch(Thunk_postevent("recap26-open"));
    let cancelled = false;
    const owner = state.storage.tempUserId;
    const key = RecapSnapshot_key(definition, owner);
    RecapLoad_cards(
      {
        records: state.storage.history,
        definition,
        ctx: {
          localTime: RecapCalendar_local(),
          groupsOf: (exercise) => RecapMuscleGroups_of(exercise, settings.exercises),
          oneRepMaxLb: (lb, reps, rpe) =>
            Weight_getOneRepMax(Weight_build(lb, "lb"), reps, Rm1Formula_fromSettings(settings), rpe).value,
          restTimerSeconds: settings.timers.workout ?? undefined,
        },
        unit: settings.units,
        owner,
        debug: __DEV__,
      },
      {
        readSnapshot: () => IndexedDBUtils_get(key),
        writeSnapshot: (json) => IndexedDBUtils_set(key, json),
        nextFrame: () => new Promise((resolve) => setTimeout(resolve, 0)),
        now: () => Date.now(),
        isCancelled: () => cancelled,
      }
    ).then((r) => {
      if (!cancelled) {
        setResult(r);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const views = useMemo(() => {
    if (result?.kind !== "cards") {
      return undefined;
    }
    const ctx = {
      year: definition.year,
      unit: settings.units,
      nameOf: (exercise: Parameters<typeof Exercise_get>[0]) => Exercise_get(exercise, settings.exercises).name,
    };
    return RecapCardView_deck(result.cards, ctx);
  }, [result]);

  const colors = Tailwind_colors();
  if (views != null) {
    return (
      <RecapDeck
        views={views}
        onClose={() => navigation.goBack()}
        onPage={(index) => dispatch(Thunk_postevent(`recap26-card-${views[index]?.key}`))}
        onShare={() => dispatch(Thunk_postevent("recap26-share"))}
      />
    );
  }
  return (
    <View className="items-center justify-center flex-1 px-8" style={{ backgroundColor: colors.purple[950] }}>
      {result?.kind === "notEnough" ? (
        <Text className="text-lg text-center" style={{ color: colors.white }}>
          Your {definition.year} recap needs at least 10 workouts this year.
        </Text>
      ) : (
        <>
          <ActivityIndicator color={colors.orange[400]} />
          <Text className="mt-4 text-base" style={{ color: colors.white }}>
            Counting your {definition.year}...
          </Text>
        </>
      )}
      <Pressable testID="recap-close" className="mt-8" onPress={() => navigation.goBack()}>
        <Text className="text-base font-bold" style={{ color: colors.orange[400] }}>
          Close
        </Text>
      </Pressable>
    </View>
  );
}
