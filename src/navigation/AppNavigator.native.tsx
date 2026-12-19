import { createContext, JSX, useContext } from "react";
import { Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Tailwind_semantic } from "../utils/tailwindConfig";
import { DashboardEvaluationProvider } from "../components/dashboard/dashboardEvaluation";
import { SheetBackdropLift, SheetBackdropPresence } from "./SheetBackdropContext";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import type {
  IOnboardingStackParamList,
  IHomeStackParamList,
  IProgramStackParamList,
  IWorkoutStackParamList,
  IGraphsStackParamList,
  IMeStackParamList,
  IRootTabParamList,
  IRootStackParamList,
} from "./types";
import type { IScreen } from "../models/screen";
import { NavScreenMain } from "./screens/NavScreenHome";
import {
  NavScreenFeedFilter,
  NavScreenFollowInvite,
  NavScreenFriendFollower,
  NavScreenFriendInvite,
  NavScreenFriendProfile,
  NavScreenFriendProgram,
  NavScreenFriendPrograms,
  NavScreenFriendRequest,
  NavScreenFriends,
  NavScreenProgramEdits,
} from "./screens/NavScreenFriends";
import {
  NavScreenPrograms,
  NavScreenEditProgram,
  NavScreenMuscles,
  NavScreenOnerms,
  NavScreenProgramSelect,
  NavScreenProgramPreview,
} from "./screens/NavScreenProgram";
import {
  NavScreenFirst,
  NavScreenUnits,
  NavScreenSetupEquipment,
  NavScreenSetupPlates,
  NavScreenHearAboutUs,
  NavScreenProgramSelectOnboarding,
  NavScreenProgramsOnboarding,
  NavScreenProgramPreviewOnboarding,
} from "./screens/NavScreenOnboarding";
import { NavScreenProgress, NavScreenFinishDay, NavScreenSubscription } from "./screens/NavScreenWorkout";
import { NavScreenDashboardEdit, NavScreenGraphs } from "./screens/NavScreenGraphs";
import { NavModalExerciseLiftoEditor } from "./modals/NavModalExerciseLiftoEditor";
import { NavModalDayLiftoEditor } from "./modals/NavModalDayLiftoEditor";
import { NavModalDashboards } from "./modals/NavModalDashboards";
import { NavModalDashboardWidget } from "./modals/NavModalDashboardWidget";
import {
  NavScreenSettings,
  NavScreenAccount,
  NavScreenTimers,
  NavScreenRm1Formula,
  NavScreenNotifications,
  NavScreenPlates,
  NavScreenEquipmentDetail,
  NavScreenGyms,
  NavScreenExercises,
  NavScreenAppleHealth,
  NavScreenGoogleHealth,
  NavScreenMuscleGroups,
  NavScreenStats,
  NavScreenMeasurements,
  NavScreenSleepNutrition,
  NavScreenExerciseStats,
  NavScreenApiKeys,
  NavScreenRecentImports,
  NavScreenImportPreview,
} from "./screens/NavScreenMe";
import { Footer2Wrapper } from "./screens/NavScreenFooter2";
import { NavModalMonthCalendar } from "./modals/NavModalMonthCalendar";
import { NavModalYearRecap } from "./modals/NavModalYearRecap";
import { NavModalTour } from "./modals/NavModalTour";
import { NavModalChangeNextDay } from "./modals/NavModalChangeNextDay";
import { NavModalExercisePicker } from "./modals/NavModalExercisePicker";
import { NavModalExerciseImageSource } from "./modals/NavModalExerciseImageSource";
import { NavModalExerciseImageLibrary } from "./modals/NavModalExerciseImageLibrary";
import { NavModalExerciseCloneLibrary } from "./modals/NavModalExerciseCloneLibrary";
import { NavModalCustomExercise } from "./modals/NavModalCustomExercise";
import { NavModalMusclesOverride } from "./modals/NavModalMusclesOverride";
import { NavModalExerciseTypesPicker } from "./modals/NavModalExerciseTypesPicker";
import { NavModalExerciseMusclesPicker } from "./modals/NavModalExerciseMusclesPicker";
import { NavModalExercisePickerSettings } from "./modals/NavModalExercisePickerSettings";
import { NavModalWeekInsightsDetails } from "./modals/NavModalWeekInsightsDetails";
import { NavModalSetSplit } from "./modals/NavModalSetSplit";
import { NavModalPlannerSettings } from "./modals/NavModalPlannerSettings";
import { NavModalMuscleGroupMusclePicker } from "./modals/NavModalMuscleGroupMusclePicker";
import { NavModalAccount } from "./modals/NavModalAccount";
import { NavModalEmailAuth } from "./modals/NavModalEmailAuth";
import { NavModalChangePassword } from "./modals/NavModalChangePassword";
import { NavModalCreateProgram } from "./modals/NavModalCreateProgram";
import { NavModalImportFromLink } from "./modals/NavModalImportFromLink";
import { NavModalProgramInfo } from "./modals/NavModalProgramInfo";
import { NavModalInputSelect } from "./modals/NavModalInputSelect";
import { NavModalStateVars } from "./modals/NavModalStateVars";
import { NavModalAcrossProgram } from "./modals/NavModalAcrossProgram";
import { NavModalCreateStateVar } from "./modals/NavModalCreateStateVar";
import { NavModalPlaygroundEditExercise } from "./modals/NavModalPlaygroundEditExercise";
import { NavModalProgramPreviewMuscles } from "./modals/NavModalProgramPreviewMuscles";
import { NavModalAmrap } from "./modals/NavModalAmrap";
import { NavModalNextWorkout } from "./modals/NavModalNextWorkout";
import { NavModalEditTarget } from "./modals/NavModalEditTarget";
import { NavModalSetTimer } from "./modals/NavModalSetTimer";
import { NavModalSetTimerEdit } from "./modals/NavModalSetTimerEdit";
import { NavModalRoundingInfo } from "./modals/NavModalRoundingInfo";
import { NavModalStatsSettings } from "./modals/NavModalStatsSettings";
import { NavModal1RM } from "./modals/NavModal1RM";
import { NavModalUpdateProgramWeight } from "./modals/NavModalUpdateProgramWeight";
import { NavModalRepMaxCalculator } from "./modals/NavModalRepMaxCalculator";
import { NavModalDayFromAdhoc } from "./modals/NavModalDayFromAdhoc";
import { NavModalEquipment } from "./modals/NavModalEquipment";
import { NavModalDate } from "./modals/NavModalDate";
import { NavModalWorkoutSuperset } from "./modals/NavModalWorkoutSuperset";
import { NavModalNewGym } from "./modals/NavModalNewGym";
import { NavModalNewEquipment } from "./modals/NavModalNewEquipment";
import { NavModalPlates } from "./modals/NavModalPlates";
import { NavModalEditProgramMenu } from "./modals/NavModalEditProgramMenu";
import { NavModalEditProgramExercisePicker } from "./modals/NavModalEditProgramExercisePicker";
import { NavModalLiftoEditorExercisePicker } from "./modals/NavModalLiftoEditorExercisePicker";
import { NavModalProgramNextDay } from "./modals/NavModalProgramNextDay";
import { NavModalProgramRevisions } from "./modals/NavModalProgramRevisions";
import { NavModalProgramImageExport } from "./modals/NavModalProgramImageExport";
import { NavModalWeekStats } from "./modals/NavModalWeekStats";
import { NavModalDayStats } from "./modals/NavModalDayStats";
import { NavModalExerciseStats } from "./modals/NavModalExerciseStats";
import { NavModalEditExerciseChange } from "./modals/NavModalEditExerciseChange";
import { NavModalWorkoutShare } from "./modals/NavModalWorkoutShare";
import { NavModalSocialShare } from "./modals/NavModalSocialShare";
import { NavModalPhotoPicker } from "./modals/NavModalPhotoPicker";
import { NavModalHelp } from "./modals/NavModalHelp";
import { NavModalAffiliate } from "./modals/NavModalAffiliate";
import { NavModalCorruptedState } from "./modals/NavModalCorruptedState";
import { NavModalLoginConflict } from "./modals/NavModalLoginConflict";
import { NavModalCoupon } from "./modals/NavModalCoupon";
import { NavModalThanksgiving } from "./modals/NavModalThanksgiving";
import { NavModalDebug } from "./modals/NavModalDebug";
import { NavModalEditMuscleGroups } from "./modals/NavModalEditMuscleGroups";
import { NavModalImportFromOtherApps } from "./modals/NavModalImportFromOtherApps";
import { NavModalSignupRequest } from "./modals/NavModalSignupRequest";
import { NavModalHearAboutUs } from "./modals/NavModalHearAboutUs";
import { NavModalSubscriptionInfo } from "./modals/NavModalSubscriptionInfo";
import { NavModalTextInput } from "./modals/NavModalTextInput";
import { NavModalEditDetails } from "./modals/NavModalEditDetails";
import { NavModalWhatsnew } from "./modals/NavModalWhatsnew";
import { NavHeader } from "./NavHeader";
import { ScreenErrorBoundary } from "../components/screenErrorBoundary";

function renderScreenWithErrorBoundary(args: {
  route: { name: string };
  navigation: { canGoBack?: () => boolean; goBack?: () => void };
  children: JSX.Element;
}): JSX.Element {
  return (
    <ScreenErrorBoundary screenName={args.route.name} navigation={args.navigation}>
      {args.children}
    </ScreenErrorBoundary>
  );
}

function renderFormSheetScreen(args: {
  route: { name: string };
  navigation: { canGoBack?: () => boolean; goBack?: () => void };
  children: JSX.Element;
}): JSX.Element {
  return (
    <>
      <SafeAreaView edges={["left", "right"]}>{renderScreenWithErrorBoundary(args)}</SafeAreaView>
      <SheetBackdropPresence />
    </>
  );
}

// The lift has to live inside whichever screen a sheet is presented over: Android draws its sheet
// and scrim in this same hierarchy, so an overlay any higher up would cover the sheet itself.
// react-navigation leaves the screen below the focused one unfrozen, so this keeps animating.
function renderPresentingScreen(args: {
  route: { name: string };
  navigation: { canGoBack?: () => boolean; goBack?: () => void };
  children: JSX.Element;
}): JSX.Element {
  return (
    <>
      <SafeAreaView
        edges={["left", "right"]}
        style={{ flex: 1, backgroundColor: Tailwind_semantic().background.default }}
      >
        {renderScreenWithErrorBoundary(args)}
      </SafeAreaView>
      <SheetBackdropLift />
    </>
  );
}

const OnboardingStack = createNativeStackNavigator<IOnboardingStackParamList>();
const HomeStack = createNativeStackNavigator<IHomeStackParamList>();
const ProgramStack = createNativeStackNavigator<IProgramStackParamList>();
const WorkoutStack = createNativeStackNavigator<IWorkoutStackParamList>();
const GraphsStack = createNativeStackNavigator<IGraphsStackParamList>();
const MeStack = createNativeStackNavigator<IMeStackParamList>();
const Tab = createBottomTabNavigator<IRootTabParamList>();
const RootStack = createNativeStackNavigator<IRootStackParamList>();

const pushAnimation = Platform.OS === "android" ? ("ios_from_right" as const) : ("slide_from_right" as const);
const pushAnimationDuration = Platform.OS === "android" ? 350 : undefined;

const stackScreenOptions = {
  headerShown: false,
  animation: pushAnimation,
  animationDuration: pushAnimationDuration,
  freezeOnBlur: true,
};
const navHeaderScreenOptions = {
  headerShown: true,
  animation: pushAnimation,
  animationDuration: pushAnimationDuration,
  freezeOnBlur: true,
  header: NavHeader,
};

function OnboardingStackScreen(): JSX.Element {
  const initialScreen = useContext(InitialScreenContext) as keyof IOnboardingStackParamList | undefined;
  return (
    <OnboardingStack.Navigator
      screenOptions={stackScreenOptions}
      screenLayout={renderScreenWithErrorBoundary}
      initialRouteName={initialScreen || "first"}
    >
      <OnboardingStack.Screen name="first" component={NavScreenFirst} />
      <OnboardingStack.Screen name="units" component={NavScreenUnits} />
      <OnboardingStack.Screen name="setupequipment" component={NavScreenSetupEquipment} />
      <OnboardingStack.Screen name="setupplates" component={NavScreenSetupPlates} />
      <OnboardingStack.Screen
        name="equipmentDetail"
        component={NavScreenEquipmentDetail}
        options={{ headerShown: true, header: NavHeader }}
      />
      <OnboardingStack.Screen
        name="hearaboutus"
        component={NavScreenHearAboutUs}
        options={{ headerShown: true, header: NavHeader }}
      />
      <OnboardingStack.Screen name="programselect" component={NavScreenProgramSelectOnboarding} />
      <OnboardingStack.Screen
        name="programs"
        component={NavScreenProgramsOnboarding}
        options={{ headerShown: true, header: NavHeader }}
      />
      <OnboardingStack.Screen
        name="programPreview"
        component={NavScreenProgramPreviewOnboarding}
        options={{ headerShown: true, header: NavHeader }}
      />
      <OnboardingStack.Screen
        name="onerms"
        component={NavScreenOnerms}
        options={{ headerShown: true, header: NavHeader }}
      />
    </OnboardingStack.Navigator>
  );
}

function HomeStackScreen(): JSX.Element {
  return (
    <HomeStack.Navigator screenOptions={stackScreenOptions} screenLayout={renderScreenWithErrorBoundary}>
      <HomeStack.Screen name="main" component={NavScreenMain} />
      <HomeStack.Screen
        name="progress"
        component={NavScreenProgress}
        getId={({ params }) => String(params?.id ?? 0)}
        options={{ headerShown: true, header: NavHeader }}
      />
      <ProgramStack.Screen
        name="exerciseStats"
        component={NavScreenExerciseStats}
        options={{ headerShown: true, header: NavHeader }}
      />
      <HomeStack.Screen
        name="friendProfile"
        component={NavScreenFriendProfile}
        options={{ headerShown: true, header: NavHeader }}
      />
      <HomeStack.Screen
        name="friendPrograms"
        component={NavScreenFriendPrograms}
        options={{ headerShown: true, header: NavHeader }}
      />
      <HomeStack.Screen
        name="friendProgram"
        component={NavScreenFriendProgram}
        options={{ headerShown: true, header: NavHeader }}
      />
      <HomeStack.Screen
        name="feedFilter"
        component={NavScreenFeedFilter}
        options={{ headerShown: true, header: NavHeader }}
      />
    </HomeStack.Navigator>
  );
}

function ProgramStackScreen(): JSX.Element {
  return (
    <ProgramStack.Navigator screenOptions={navHeaderScreenOptions} screenLayout={renderScreenWithErrorBoundary}>
      <ProgramStack.Screen name="programs" component={NavScreenPrograms} />
      <ProgramStack.Screen name="editProgram" component={NavScreenEditProgram} />
      <ProgramStack.Screen name="onerms" component={NavScreenOnerms} />
      <ProgramStack.Screen name="programselect" component={NavScreenProgramSelect} />
      <ProgramStack.Screen name="programPreview" component={NavScreenProgramPreview} />
      <ProgramStack.Screen name="exerciseStats" component={NavScreenExerciseStats} />
      <ProgramStack.Screen name="programEdits" component={NavScreenProgramEdits} />
    </ProgramStack.Navigator>
  );
}

function WorkoutStackScreen(): JSX.Element {
  return (
    <WorkoutStack.Navigator screenOptions={stackScreenOptions} screenLayout={renderScreenWithErrorBoundary}>
      <WorkoutStack.Screen
        name="progress"
        component={NavScreenProgress}
        getId={({ params }) => String(params?.id ?? 0)}
        options={{ headerShown: true, header: NavHeader }}
      />
      <WorkoutStack.Screen
        name="finishDay"
        component={NavScreenFinishDay}
        options={{ headerShown: true, header: NavHeader }}
      />
      <WorkoutStack.Screen
        name="muscles"
        component={NavScreenMuscles}
        options={{ headerShown: true, header: NavHeader }}
      />
      <WorkoutStack.Screen
        name="exerciseStats"
        component={NavScreenExerciseStats}
        options={{ headerShown: true, header: NavHeader }}
      />
    </WorkoutStack.Navigator>
  );
}

function GraphsStackScreen(): JSX.Element {
  return (
    <GraphsStack.Navigator screenOptions={stackScreenOptions} screenLayout={renderScreenWithErrorBoundary}>
      <GraphsStack.Screen
        name="graphsList"
        component={NavScreenGraphs}
        options={{ headerShown: true, header: NavHeader }}
      />
      <GraphsStack.Screen
        name="dashboardEdit"
        component={NavScreenDashboardEdit}
        options={{ headerShown: true, header: NavHeader }}
      />
      <GraphsStack.Screen
        name="progress"
        component={NavScreenProgress}
        getId={({ params }) => String(params?.id ?? 0)}
        options={{ headerShown: true, header: NavHeader }}
      />
    </GraphsStack.Navigator>
  );
}

function MeStackScreen(): JSX.Element {
  return (
    <MeStack.Navigator screenOptions={navHeaderScreenOptions} screenLayout={renderScreenWithErrorBoundary}>
      <MeStack.Screen name="settings" component={NavScreenSettings} />
      <MeStack.Screen name="account" component={NavScreenAccount} />
      <MeStack.Screen name="timers" component={NavScreenTimers} />
      <MeStack.Screen name="rm1Formula" component={NavScreenRm1Formula} />
      <MeStack.Screen name="notifications" component={NavScreenNotifications} />
      <MeStack.Screen name="plates" component={NavScreenPlates} />
      <MeStack.Screen name="equipmentDetail" component={NavScreenEquipmentDetail} />
      <MeStack.Screen name="gyms" component={NavScreenGyms} />
      <MeStack.Screen name="exercises" component={NavScreenExercises} />
      <MeStack.Screen name="appleHealth" component={NavScreenAppleHealth} />
      <MeStack.Screen name="googleHealth" component={NavScreenGoogleHealth} />
      <MeStack.Screen name="muscleGroups" component={NavScreenMuscleGroups} />
      <MeStack.Screen name="stats" component={NavScreenStats} />
      <MeStack.Screen name="measurements" component={NavScreenMeasurements} />
      <MeStack.Screen name="sleepNutrition" component={NavScreenSleepNutrition} />
      <MeStack.Screen name="exerciseStats" component={NavScreenExerciseStats} />
      <MeStack.Screen name="apiKeys" component={NavScreenApiKeys} />
      <MeStack.Screen name="recentImports" component={NavScreenRecentImports} />
      <MeStack.Screen name="importPreview" component={NavScreenImportPreview} />
      <MeStack.Screen name="programs" component={NavScreenPrograms} />
      <MeStack.Screen name="progress" component={NavScreenProgress} getId={({ params }) => String(params?.id ?? 0)} />
      <MeStack.Screen name="onerms" component={NavScreenOnerms} />
      <MeStack.Screen name="editProgram" component={NavScreenEditProgram} />
      <MeStack.Screen name="programPreview" component={NavScreenProgramPreview} />
      <MeStack.Screen name="friends" component={NavScreenFriends} />
      <MeStack.Screen name="friendInvite" component={NavScreenFriendInvite} />
      <MeStack.Screen name="followInvite" component={NavScreenFollowInvite} />
      <MeStack.Screen name="friendRequest" component={NavScreenFriendRequest} />
      <MeStack.Screen name="friendFollower" component={NavScreenFriendFollower} />
      <MeStack.Screen name="friendProfile" component={NavScreenFriendProfile} />
      <MeStack.Screen name="friendPrograms" component={NavScreenFriendPrograms} />
      <MeStack.Screen name="friendProgram" component={NavScreenFriendProgram} />
      <MeStack.Screen name="programEdits" component={NavScreenProgramEdits} />
    </MeStack.Navigator>
  );
}

const tabScreenOptions = { headerShown: false };

function MainTabsScreen(): JSX.Element {
  return (
    <Tab.Navigator screenOptions={tabScreenOptions} tabBar={(tabProps) => <Footer2Wrapper {...tabProps} />}>
      <Tab.Screen name="home" component={HomeStackScreen} />
      <Tab.Screen name="program" component={ProgramStackScreen} />
      <Tab.Screen name="workout" component={WorkoutStackScreen} />
      <Tab.Screen name="graphs" component={GraphsStackScreen} />
      <Tab.Screen name="me" component={MeStackScreen} />
    </Tab.Navigator>
  );
}

const onboardingScreens: IScreen[] = [
  "first",
  "units",
  "setupequipment",
  "setupplates",
  "hearaboutus",
  "programselect",
];

const InitialScreenContext = createContext<IScreen | undefined>(undefined);

export function AppNavigator(props: { initialScreen?: IScreen }): JSX.Element {
  const { initialScreen } = props;
  const isOnboarding = initialScreen ? onboardingScreens.includes(initialScreen) : false;
  return (
    <DashboardEvaluationProvider>
      <InitialScreenContext.Provider value={initialScreen}>
        <RootStack.Navigator
          screenOptions={{ headerShown: false, animation: "none", freezeOnBlur: true }}
          screenLayout={renderScreenWithErrorBoundary}
          initialRouteName={isOnboarding ? "onboarding" : "mainTabs"}
        >
          <RootStack.Group screenLayout={renderPresentingScreen}>
            <RootStack.Screen name="onboarding" component={OnboardingStackScreen} />
            <RootStack.Screen name="mainTabs" component={MainTabsScreen} />
            <RootStack.Screen
              name="subscription"
              component={NavScreenSubscription}
              options={{ headerShown: true, header: NavHeader }}
            />
          </RootStack.Group>
          <RootStack.Group
            screenOptions={{
              presentation: "transparentModal",
              headerShown: false,
              animation: "none",
            }}
          >
            <RootStack.Screen name="monthCalendarModal" component={NavModalMonthCalendar} />
            <RootStack.Screen name="yearRecapModal" component={NavModalYearRecap} />
            <RootStack.Screen name="exerciseLiftoEditorModal" component={NavModalExerciseLiftoEditor} />
            <RootStack.Screen name="dayLiftoEditorModal" component={NavModalDayLiftoEditor} />
            <RootStack.Screen name="dashboardsModal" component={NavModalDashboards} />
            <RootStack.Screen name="programRevisionsModal" component={NavModalProgramRevisions} />
            <RootStack.Screen name="programImageExportModal" component={NavModalProgramImageExport} />
            <RootStack.Screen name="exercisePickerModal" component={NavModalExercisePicker} />
            <RootStack.Screen name="exerciseImageLibraryModal" component={NavModalExerciseImageLibrary} />
            <RootStack.Screen name="exerciseCloneLibraryModal" component={NavModalExerciseCloneLibrary} />
            <RootStack.Screen name="customExerciseModal" component={NavModalCustomExercise} />
            <RootStack.Screen name="editProgramExercisePickerModal" component={NavModalEditProgramExercisePicker} />
            <RootStack.Screen name="liftoEditorExercisePickerModal" component={NavModalLiftoEditorExercisePicker} />
            <RootStack.Screen name="dashboardWidgetModal" component={NavModalDashboardWidget} />
            {/* Sheets that host the custom keypad. Not formSheets: that sheet takes its height when
              it is first laid out and never grows, so on Android the keypad landed below the
              bottom of the screen. These draw their own sheet, which can grow. */}
            <RootStack.Screen name="stateVarsModal" component={NavModalStateVars} />
            <RootStack.Screen name="acrossProgramModal" component={NavModalAcrossProgram} />
            <RootStack.Screen name="editSetTargetModal" component={NavModalEditTarget} />
            <RootStack.Screen name="updateProgramWeightModal" component={NavModalUpdateProgramWeight} />
            <RootStack.Screen name="equipmentModal" component={NavModalEquipment} />
          </RootStack.Group>
          <RootStack.Group
            screenLayout={renderFormSheetScreen}
            screenOptions={{
              presentation: "formSheet",
              headerShown: false,
              animation: "default",
              sheetAllowedDetents: "fitToContents",
              sheetGrabberVisible: true,
              contentStyle: { backgroundColor: Tailwind_semantic().background.default },
            }}
          >
            <RootStack.Screen name="weekInsightsDetailsModal" component={NavModalWeekInsightsDetails} />
            <RootStack.Screen name="setSplitModal" component={NavModalSetSplit} />
            <RootStack.Screen name="plannerSettingsModal" component={NavModalPlannerSettings} />
            <RootStack.Screen name="muscleGroupMusclePickerModal" component={NavModalMuscleGroupMusclePicker} />
            <RootStack.Screen name="accountModal" component={NavModalAccount} />
            <RootStack.Screen name="emailAuthModal" component={NavModalEmailAuth} />
            <RootStack.Screen name="changePasswordModal" component={NavModalChangePassword} />
            <RootStack.Screen name="createProgramModal" component={NavModalCreateProgram} />
            <RootStack.Screen name="importFromLinkModal" component={NavModalImportFromLink} />
            <RootStack.Screen name="programInfoModal" component={NavModalProgramInfo} />
            <RootStack.Screen name="inputSelectModal" component={NavModalInputSelect} />
            <RootStack.Screen name="createStateVarModal" component={NavModalCreateStateVar} />
            <RootStack.Screen name="playgroundEditModal" component={NavModalPlaygroundEditExercise} />
            <RootStack.Screen name="amrapModal" component={NavModalAmrap} />
            <RootStack.Screen
              name="setTimerModal"
              component={NavModalSetTimer}
              options={{ sheetAllowedDetents: "fitToContents" }}
            />
            <RootStack.Screen
              name="setTimerEditModal"
              component={NavModalSetTimerEdit}
              options={{ sheetAllowedDetents: "fitToContents" }}
            />
            <RootStack.Screen
              name="roundingInfoModal"
              component={NavModalRoundingInfo}
              options={{ sheetAllowedDetents: "fitToContents" }}
            />
            <RootStack.Screen name="programPreviewMusclesModal" component={NavModalProgramPreviewMuscles} />
            <RootStack.Screen name="nextWorkoutModal" component={NavModalNextWorkout} />
            <RootStack.Screen name="statsSettingsModal" component={NavModalStatsSettings} />
            <RootStack.Screen name="rm1Modal" component={NavModal1RM} />
            <RootStack.Screen name="repMaxCalculatorModal" component={NavModalRepMaxCalculator} />
            <RootStack.Screen name="dayFromAdhocModal" component={NavModalDayFromAdhoc} />
            <RootStack.Screen name="dateModal" component={NavModalDate} />
            <RootStack.Screen name="supersetPickerModal" component={NavModalWorkoutSuperset} />
            <RootStack.Screen name="exerciseImageSourceModal" component={NavModalExerciseImageSource} />
            <RootStack.Screen name="exercisePickerSettingsModal" component={NavModalExercisePickerSettings} />
            <RootStack.Screen name="exerciseTypesPickerModal" component={NavModalExerciseTypesPicker} />
            <RootStack.Screen name="newGymModal" component={NavModalNewGym} />
            <RootStack.Screen name="newEquipmentModal" component={NavModalNewEquipment} />
            <RootStack.Screen name="newPlateModal" component={NavModalPlates} />
            <RootStack.Screen name="exerciseMusclesPickerModal" component={NavModalExerciseMusclesPicker} />
            <RootStack.Screen name="editProgramMenuModal" component={NavModalEditProgramMenu} />
            <RootStack.Screen name="musclesOverrideModal" component={NavModalMusclesOverride} />
            <RootStack.Screen name="programNextDayModal" component={NavModalProgramNextDay} />
            <RootStack.Screen name="weekStatsModal" component={NavModalWeekStats} />
            <RootStack.Screen name="dayStatsModal" component={NavModalDayStats} />
            <RootStack.Screen name="exerciseStatsModal" component={NavModalExerciseStats} />
            <RootStack.Screen name="editExerciseChangeModal" component={NavModalEditExerciseChange} />
            <RootStack.Screen name="workoutShareModal" component={NavModalWorkoutShare} />
            <RootStack.Screen
              name="socialShareModal"
              component={NavModalSocialShare}
              options={{ sheetAllowedDetents: [0.9] }}
            />
            <RootStack.Screen name="photoPickerModal" component={NavModalPhotoPicker} />
            <RootStack.Screen name="tourModal" component={NavModalTour} />
            <RootStack.Screen name="helpModal" component={NavModalHelp} />
            <RootStack.Screen name="affiliateModal" component={NavModalAffiliate} />
            <RootStack.Screen name="couponModal" component={NavModalCoupon} />
            <RootStack.Screen name="thanksgivingModal" component={NavModalThanksgiving} />
            <RootStack.Screen name="debugModal" component={NavModalDebug} />
            <RootStack.Screen name="editMuscleGroupsModal" component={NavModalEditMuscleGroups} />
            <RootStack.Screen name="importFromOtherAppsModal" component={NavModalImportFromOtherApps} />
            <RootStack.Screen name="signupRequestModal" component={NavModalSignupRequest} />
            <RootStack.Screen name="hearAboutUsModal" component={NavModalHearAboutUs} />
            <RootStack.Screen name="subscriptionInfoModal" component={NavModalSubscriptionInfo} />
            <RootStack.Screen name="textInputModal" component={NavModalTextInput} />
            <RootStack.Screen name="editDetailsModal" component={NavModalEditDetails} />
            <RootStack.Screen
              name="whatsnewModal"
              component={NavModalWhatsnew}
              options={{ sheetAllowedDetents: [0.9] }}
            />
            <RootStack.Screen
              name="corruptedStateModal"
              component={NavModalCorruptedState}
              options={{ gestureEnabled: false }}
            />
            <RootStack.Screen
              name="loginConflictModal"
              component={NavModalLoginConflict}
              options={{ gestureEnabled: false, sheetGrabberVisible: false }}
            />
            <RootStack.Screen name="changeNextDayModal" component={NavModalChangeNextDay} />
          </RootStack.Group>
        </RootStack.Navigator>
      </InitialScreenContext.Provider>
    </DashboardEvaluationProvider>
  );
}
