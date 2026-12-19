import { JSX, useEffect } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRoute } from "@react-navigation/native";
import { useTrackedState, useTrackedDispatch, untrack } from "../TrackedStateContext";
import { buildNavCommon, trackedSocial } from "../utils";
import { ProgramHistoryView } from "../../components/programHistory";
import { ChooseProgramView } from "../../components/chooseProgram";
import { Program_getProgram } from "../../models/program";
import { useScreenPerf } from "../../utils/useScreenPerf";
import { ImagePreloader_preload } from "../../utils/imagePreloader";
import { RecapDefinition_2026 } from "../../models/recap/recapDefinition";
import { YearRecapPromo_qualifies, YearRecapPromo_showBanner } from "../../models/recap/yearRecapPromo";
import { RecapAssets_action } from "../../models/recap/recapAssets";
import { RecapAssetStore_sync } from "../../components/recap/recapAssetStore";

const subscriptionImages = ["/images/subscriptionhero.png"];

export function NavScreenMain(): JSX.Element {
  const state = useTrackedState();
  const dispatch = useTrackedDispatch();
  useScreenPerf("main");

  useEffect(() => {
    for (const path of subscriptionImages) {
      ImagePreloader_preload(path);
    }
  }, []);
  const navCommon = untrack(buildNavCommon(state));
  const route = useRoute<{ key: string; name: "main"; params?: { historyRecordId?: number } }>();
  const ongoingProgress = untrack(state.storage.progress?.[0]);
  const currentProgram = untrack(
    state.storage.currentProgramId != null ? Program_getProgram(state, state.storage.currentProgramId) : undefined
  );
  const insets = useSafeAreaInsets();
  const recapQualifies = YearRecapPromo_qualifies(untrack(state.storage.history), RecapDefinition_2026);

  useEffect(() => {
    RecapAssetStore_sync(
      RecapDefinition_2026,
      RecapAssets_action(Date.now(), RecapDefinition_2026, recapQualifies)
    ).catch(() => undefined);
  }, [recapQualifies]);

  if (currentProgram == null) {
    return (
      <View className="flex-1 bg-background-default" style={{ paddingTop: insets.top }}>
        <ChooseProgramView
          navCommon={navCommon}
          settings={untrack(state.storage.settings)}
          dispatch={dispatch}
          progress={ongoingProgress}
          programs={untrack(state.programs || [])}
          programsIndex={untrack(state.programsIndex || [])}
          customPrograms={untrack(state.storage.programs || [])}
          editProgramId={ongoingProgress?.programId}
          hasBottomNav={true}
        />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-background-default" style={{ paddingTop: insets.top }}>
      <ProgramHistoryView
        progress={ongoingProgress}
        navCommon={navCommon}
        program={currentProgram}
        settings={untrack(state.storage.settings)}
        history={untrack(state.storage.history)}
        subscription={untrack(state.storage.subscription)}
        dispatch={dispatch}
        initialHistoryRecordId={route.params?.historyRecordId}
        social={trackedSocial(state)}
        showRecapBanner={YearRecapPromo_showBanner(
          Date.now(),
          recapQualifies,
          state.storage.helps,
          RecapDefinition_2026
        )}
      />
    </View>
  );
}
