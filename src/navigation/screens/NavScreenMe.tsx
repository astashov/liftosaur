import { JSX, useMemo } from "react";
import { View } from "react-native";
import { useRoute } from "@react-navigation/native";
import { useAppState } from "../StateContext";
import { buildNavCommon, programEditsOfExistingPrograms } from "../utils";
import { NavScreenContent } from "../NavScreenContent";
import { ScreenSettings as ScreenSettingsComponent } from "../../components/screenSettings";
import { RecapDefinition_2026 } from "../../models/recap/recapDefinition";
import { YearRecapPromo_qualifies, YearRecapPromo_showSettingsRow } from "../../models/recap/yearRecapPromo";
import { ScreenAccount as ScreenAccountComponent } from "../../components/screenAccount";
import { ScreenApiKeys as ScreenApiKeysComponent } from "../../components/screenApiKeys";
import { ScreenTimers as ScreenTimersComponent } from "../../components/screenTimers";
import { ScreenRm1Formula } from "../../components/screenRm1Formula";
import { Rm1Formula_fromSettings } from "../../models/rm1Formula";
import { ScreenNotifications } from "../../components/screenNotifications";
import { ScreenEquipment } from "../../components/screenEquipment";
import { ScreenEquipmentDetail } from "../../components/screenEquipmentDetail";
import { ScreenGyms as ScreenGymsComponent } from "../../components/screenGyms";
import { ScreenExercises as ScreenExercisesComponent } from "../../components/screenExercises";
import { ScreenAppleHealthSettings as ScreenAppleHealthSettingsComponent } from "../../components/screenAppleHealthSettings";
import { ScreenGoogleHealthSettings as ScreenGoogleHealthSettingsComponent } from "../../components/screenGoogleHealthSettings";
import { ScreenMuscleGroups as ScreenMuscleGroupsComponent } from "../../components/screenMuscleGroups";
import { ScreenStats as ScreenStatsComponent } from "../../components/screenStats";
import { ScreenMeasurements as ScreenMeasurementsComponent } from "../../components/screenMeasurements";
import { ScreenSleepNutrition as ScreenSleepNutritionComponent } from "../../components/screenSleepNutrition";
import { SocialState_pendingRequestCount, SocialState_unseenProgramEdits } from "../../models/socialState";
import { ScreenExerciseStats as ScreenExerciseStatsComponent } from "../../components/screenExerciseStats";
import { ScreenRecentImports as ScreenRecentImportsComponent } from "../../components/screenRecentImports";
import { ScreenImportPreview as ScreenImportPreviewComponent } from "../../components/screenImportPreview";
import { Program_getCurrentOrEmpty, Program_getProgram } from "../../models/program";
import { Exercise_find, Exercise_toKey } from "../../models/exercise";
import { Equipment_getEquipmentOfGym } from "../../models/equipment";
import { Thunk_pullScreen } from "../../ducks/thunks";
import { useAppContext } from "../../components/appContext";

export function NavScreenSettings(): JSX.Element {
  const { state, dispatch } = useAppState();
  const subscription = state.storage.subscription;
  const settings = state.storage.settings;
  const stats = state.storage.stats;
  const loading = state.loading;
  const user = state.user;
  const tempUserId = state.storage.tempUserId;
  const currentProgram =
    state.storage.currentProgramId != null ? Program_getProgram(state, state.storage.currentProgramId) : undefined;
  const isOngoingProgress = (state.storage.progress?.length ?? 0) > 0;
  const pendingFollowRequests = SocialState_pendingRequestCount(state.social, state.user?.id);
  const unseenProgramEdits = SocialState_unseenProgramEdits(programEditsOfExistingPrograms(state));
  const navCommon = useMemo(
    () => ({
      loading,
      currentProgram,
      settings,
      isOngoingProgress,
      stats,
      userId: user?.id,
      pendingFollowRequests,
      unseenProgramEdits,
    }),
    [loading, currentProgram, settings, isOngoingProgress, stats, user, pendingFollowRequests, unseenProgramEdits]
  );
  return (
    <NavScreenContent>
      <ScreenSettingsComponent
        stats={stats}
        tempUserId={tempUserId}
        navCommon={navCommon}
        subscription={subscription}
        dispatch={dispatch}
        user={user}
        currentProgramName={currentProgram?.name || ""}
        settings={settings}
        importSessions={state.storage.importSessions}
        showYearRecap={YearRecapPromo_showSettingsRow(
          Date.now(),
          YearRecapPromo_qualifies(state.storage.history, RecapDefinition_2026),
          RecapDefinition_2026
        )}
      />
    </NavScreenContent>
  );
}

export function NavScreenAccount(): JSX.Element {
  const { state, dispatch } = useAppState();
  const navCommon = buildNavCommon(state);
  return (
    <NavScreenContent>
      <ScreenAccountComponent
        navCommon={navCommon}
        dispatch={dispatch}
        email={state.user?.email}
        userId={state.user?.id}
        nosync={state.nosync}
        storage={state.storage}
        subscriptionStatus={state.subscriptionStatus}
        subscriptionStatusLoading={state.subscriptionStatusLoading}
        ownedLifetime={state.ownedLifetime}
      />
    </NavScreenContent>
  );
}

export function NavScreenNotifications(): JSX.Element {
  const { state, dispatch } = useAppState();
  return (
    <NavScreenContent>
      <ScreenNotifications
        dispatch={dispatch}
        settings={state.storage.settings}
        subscription={state.storage.subscription}
      />
    </NavScreenContent>
  );
}

export function NavScreenTimers(): JSX.Element {
  const { state, dispatch } = useAppState();
  const navCommon = buildNavCommon(state);
  return (
    <NavScreenContent>
      <ScreenTimersComponent navCommon={navCommon} dispatch={dispatch} timers={state.storage.settings.timers} />
    </NavScreenContent>
  );
}

export function NavScreenRm1Formula(): JSX.Element {
  const { state, dispatch } = useAppState();
  return (
    <NavScreenContent>
      <ScreenRm1Formula dispatch={dispatch} formula={Rm1Formula_fromSettings(state.storage.settings)} />
    </NavScreenContent>
  );
}

export function NavScreenEquipmentDetail(): JSX.Element {
  const { state, dispatch } = useAppState();
  const route = useRoute<{ key: string; name: "equipmentDetail"; params: { gymId: string; equipmentId: string } }>();
  return (
    <ScreenEquipmentDetail
      gymId={route.params.gymId}
      equipmentId={route.params.equipmentId}
      settings={state.storage.settings}
      dispatch={dispatch}
    />
  );
}

export function NavScreenPlates(): JSX.Element {
  const { state, dispatch } = useAppState();
  const navCommon = buildNavCommon(state);
  const allEquipment = Equipment_getEquipmentOfGym(state.storage.settings, state.selectedGymId);
  return (
    <ScreenEquipment
      stats={state.storage.stats}
      navCommon={navCommon}
      allEquipment={allEquipment}
      expandedEquipment={state.defaultEquipmentExpanded}
      selectedGymId={state.selectedGymId}
      dispatch={dispatch}
      settings={state.storage.settings}
    />
  );
}

export function NavScreenGyms(): JSX.Element {
  const { state, dispatch } = useAppState();
  const navCommon = buildNavCommon(state);
  return (
    <NavScreenContent>
      <ScreenGymsComponent
        navCommon={navCommon}
        expandedEquipment={state.defaultEquipmentExpanded}
        dispatch={dispatch}
        settings={state.storage.settings}
      />
    </NavScreenContent>
  );
}

export function NavScreenExercises(): JSX.Element {
  const { state, dispatch } = useAppState();
  const navCommon = buildNavCommon(state);
  const currentProgram = Program_getCurrentOrEmpty(state.storage.programs, state.storage.currentProgramId);
  return (
    <NavScreenContent>
      <ScreenExercisesComponent
        navCommon={navCommon}
        settings={state.storage.settings}
        dispatch={dispatch}
        program={currentProgram}
        history={state.storage.history}
      />
    </NavScreenContent>
  );
}

export function NavScreenAppleHealth(): JSX.Element {
  const { state, dispatch } = useAppState();
  const navCommon = buildNavCommon(state);
  return (
    <NavScreenContent>
      <ScreenAppleHealthSettingsComponent navCommon={navCommon} dispatch={dispatch} settings={state.storage.settings} />
    </NavScreenContent>
  );
}

export function NavScreenGoogleHealth(): JSX.Element {
  const { state, dispatch } = useAppState();
  const navCommon = buildNavCommon(state);
  return (
    <NavScreenContent>
      <ScreenGoogleHealthSettingsComponent
        navCommon={navCommon}
        dispatch={dispatch}
        settings={state.storage.settings}
      />
    </NavScreenContent>
  );
}

export function NavScreenMuscleGroups(): JSX.Element {
  const { state, dispatch } = useAppState();
  const navCommon = buildNavCommon(state);
  return (
    <NavScreenContent>
      <ScreenMuscleGroupsComponent navCommon={navCommon} dispatch={dispatch} settings={state.storage.settings} />
    </NavScreenContent>
  );
}

export function NavScreenStats(): JSX.Element {
  const { state, dispatch } = useAppState();
  const navCommon = buildNavCommon(state);
  return (
    <NavScreenContent>
      <ScreenStatsComponent
        navCommon={navCommon}
        dispatch={dispatch}
        settings={state.storage.settings}
        stats={state.storage.stats}
      />
    </NavScreenContent>
  );
}

export function NavScreenMeasurements(): JSX.Element {
  const { state, dispatch } = useAppState();
  const navCommon = buildNavCommon(state);
  const route = useRoute<{ key: string; name: "measurements"; params?: { key?: import("../../types").IStatsKey } }>();
  return (
    <NavScreenContent>
      <ScreenMeasurementsComponent
        navCommon={navCommon}
        subscription={state.storage.subscription}
        dispatch={dispatch}
        settings={state.storage.settings}
        stats={state.storage.stats}
        initialKey={route.params?.key}
      />
    </NavScreenContent>
  );
}

export function NavScreenSleepNutrition(): JSX.Element {
  const { state, dispatch } = useAppState();
  const navCommon = buildNavCommon(state);
  return (
    <NavScreenContent>
      <ScreenSleepNutritionComponent
        navCommon={navCommon}
        dispatch={dispatch}
        settings={state.storage.settings}
        subscription={state.storage.subscription}
        stats={state.storage.stats}
      />
    </NavScreenContent>
  );
}

export function NavScreenExerciseStats(): JSX.Element {
  const { state, dispatch } = useAppState();
  const navCommon = buildNavCommon(state);
  const currentProgram =
    state.storage.currentProgramId != null ? Program_getProgram(state, state.storage.currentProgramId) : undefined;
  const exercise = state.viewExerciseType
    ? Exercise_find(state.viewExerciseType, state.storage.settings.exercises)
    : undefined;
  if (exercise == null) {
    setTimeout(() => dispatch(Thunk_pullScreen()), 0);
    return (
      <NavScreenContent>
        <></>
      </NavScreenContent>
    );
  }
  return (
    <NavScreenContent>
      <ScreenExerciseStatsComponent
        navCommon={navCommon}
        currentProgram={currentProgram}
        key={Exercise_toKey(exercise)}
        history={state.storage.history}
        dispatch={dispatch}
        exerciseType={exercise}
        settings={state.storage.settings}
        subscription={state.storage.subscription}
      />
    </NavScreenContent>
  );
}

export function NavScreenApiKeys(): JSX.Element {
  const { state, dispatch } = useAppState();
  const { service } = useAppContext();
  const navCommon = buildNavCommon(state);
  return (
    <NavScreenContent>
      <ScreenApiKeysComponent
        navCommon={navCommon}
        dispatch={dispatch}
        service={service}
        subscription={state.storage.subscription}
        userId={state.user?.id}
      />
    </NavScreenContent>
  );
}

export function NavScreenRecentImports(): JSX.Element {
  const { state, dispatch } = useAppState();
  return (
    <NavScreenContent>
      <ScreenRecentImportsComponent dispatch={dispatch} importSessions={state.storage.importSessions} />
    </NavScreenContent>
  );
}

export function NavScreenImportPreview(): JSX.Element {
  const { state, dispatch } = useAppState();
  const preview = state.importPreview;
  if (preview == null) {
    return <View className="flex-1 bg-background-default" />;
  }
  return (
    <View className="flex-1 bg-background-default">
      <ScreenImportPreviewComponent
        dispatch={dispatch}
        preview={preview}
        history={state.storage.history}
        settings={state.storage.settings}
      />
    </View>
  );
}
