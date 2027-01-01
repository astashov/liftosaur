import "../global.css";
import React, { useMemo, useRef, useState, useEffect } from "react";
import { ActivityIndicator, AppState, InteractionManager, Linking, NativeModules, Platform, View } from "react-native";
import { Client as RollbarClient } from "rollbar-react-native";
import RB from "rollbar";
import { Analytics_disable, Analytics_initialize, Analytics_setUserId } from "./utils/analytics";
import { RollbarUtils_config } from "./utils/rollbar";
import { AppAttribution_get } from "./utils/appAttribution";
import { Ota_init, Ota_activeBundleIdSync } from "./utils/ota";
import { RN_COMMIT_HASH, RN_FULL_COMMIT_HASH, RN_ROLLBAR_CLIENT_TOKEN } from "./rnBuildInfo";
import { localdomain, localapidomain, localport, localapiport, localRollbarClientToken } from "./localdomain";

declare let Rollbar: RB;

declare let __HOST__: string;
declare const __PERF__: boolean | undefined;
declare const __LOCAL_ASSETS__: boolean | undefined;

// Inject compile-time constants that are normally provided by webpack's DefinePlugin.
// Metro doesn't have an equivalent, so we attach them to globalThis at module init.
// Toggle the `useLocal` flag for local development vs production.
// Dev hosts come from localdomain.js so each git worktree's native build targets
// its own dev/api/streaming ports (see scripts/worktree-create.sh).
// A PERF=1 release build also targets local: its traces post to the devserver's /api/_dev/perf.
const useLocal = __DEV__ || (typeof __PERF__ !== "undefined" && __PERF__ === true);
const localAssets = typeof __LOCAL_ASSETS__ !== "undefined" && __LOCAL_ASSETS__ === true;
const nativeHost =
  useLocal || localAssets ? `https://${localdomain}.liftosaur.com:${localport}` : "https://www.liftosaur.com";
const nativeApiHost = useLocal
  ? `https://${localapidomain}.liftosaur.com:${localapiport}`
  : "https://api3.liftosaur.com";
const globalAny = globalThis as unknown as {
  __HOST__: string;
  __API_HOST__: string;
  __ENV__: string;
  __COMMIT_HASH__: string;
  __FULL_COMMIT_HASH__: string;
};
globalAny.__HOST__ = nativeHost;
globalAny.__API_HOST__ = nativeApiHost;
globalAny.__ENV__ = Platform.OS === "ios" ? "ios-rn" : "android-rn";
globalAny.__COMMIT_HASH__ = RN_COMMIT_HASH;
globalAny.__FULL_COMMIT_HASH__ = RN_FULL_COMMIT_HASH;

interface IRollbarFrame {
  filename?: string;
}
interface IRollbarPayload {
  body?: {
    trace?: { frames?: IRollbarFrame[] };
    trace_chain?: { frames?: IRollbarFrame[] }[];
  };
}

// Rollbar source-map matching: sourcemaps are uploaded as bundle/<updateId>-<platform>.js
// (see scripts/uploadRnSourcemaps.sh). Rewrite any frame whose filename looks like our
// JS bundle to that canonical URL. Falls back to "embedded" when no OTA bundle is active.
const BUNDLE_FRAME_PATTERN = /main\.jsbundle|index\.android\.bundle|\/updates\/[^/]+\/[^/]+\/[^/]+\//;

function rewriteRollbarFrames(payload: IRollbarPayload): void {
  const updateId = Ota_activeBundleIdSync() ?? "embedded";
  const canonical = `https://www.liftosaur.com/bundle/${updateId}-${Platform.OS}.js`;
  const traces = [payload?.body?.trace, ...(payload?.body?.trace_chain ?? [])];
  for (const trace of traces) {
    const frames = trace?.frames;
    if (!Array.isArray(frames)) {
      continue;
    }
    for (const f of frames) {
      if (typeof f?.filename !== "string") {
        continue;
      }
      if (!BUNDLE_FRAME_PATTERN.test(f.filename)) {
        continue;
      }
      f.filename = canonical;
    }
  }
}

// JS-reported items don't pass through the native Rollbar SDKs, so mirror the
// client.ios/client.android fields those SDKs attach to native crash reports.
// rollbar-react-native builds the same attributes natively for its
// captureDeviceInfo option, but nests them under client.os — fetch them
// directly and place them at the path native crashes use.
function rollbarClientAttribution(): Record<string, unknown> {
  let device: Record<string, unknown> = {};
  try {
    const native = (NativeModules as { RollbarReactNative?: { deviceAttributes?: () => string } }).RollbarReactNative;
    const raw = native?.deviceAttributes?.();
    device = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
  } catch {
    device = {};
  }
  if (Platform.OS === "ios") {
    return { ios: device };
  }
  if (Platform.OS === "android") {
    // deviceAttributes lacks version_code, which native crash reports do include
    return { android: { ...device, version_code: AppAttribution_get().androidVersion } };
  }
  return {};
}

const rollbarToken = RN_ROLLBAR_CLIENT_TOKEN || localRollbarClientToken;

// Without a token MainApplication.kt skips the native init, and RollbarReactNative.setPerson
// then throws a NullPointerException, so the client must not exist at all.
const rollbarClient =
  rollbarToken && !__DEV__
    ? new RollbarClient({
        accessToken: rollbarToken,
        captureUncaught: true,
        captureUnhandledRejections: true,
        payload: {
          environment: Platform.OS === "ios" ? "ios-rn" : "android-rn",
          client: {
            javascript: {
              source_map_enabled: true,
              code_version: RN_FULL_COMMIT_HASH,
              guess_uncaught_frames: true,
            },
            ...rollbarClientAttribution(),
          },
        },
        transform: rewriteRollbarFrames,
      })
    : undefined;

const rollbarShim = {
  error: (obj: unknown, extra?: unknown) => rollbarClient?.error(obj as never, extra as never),
  warning: (obj: unknown, extra?: unknown) => rollbarClient?.warning(obj as never, extra as never),
  warn: (obj: unknown, extra?: unknown) => rollbarClient?.warning(obj as never, extra as never),
  info: (obj: unknown, extra?: unknown) => rollbarClient?.info(obj as never, extra as never),
  debug: (obj: unknown, extra?: unknown) => rollbarClient?.debug(obj as never, extra as never),
  critical: (obj: unknown, extra?: unknown) => rollbarClient?.critical(obj as never, extra as never),
  log: (obj: unknown, extra?: unknown) => rollbarClient?.log(obj as never, extra as never),
  configure: (config: { payload?: { person?: { id?: string; email?: string; username?: string } } }) => {
    const person = config?.payload?.person;
    if (person?.id) {
      rollbarClient?.setPerson(person.id, person.username ?? null, person.email ?? null);
    }
  },
};
(globalThis as unknown as { Rollbar: unknown }).Rollbar = rollbarShim;

if (__DEV__) {
  const formatTime = (): string => {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const ss = String(now.getSeconds()).padStart(2, "0");
    const ms = String(now.getMilliseconds()).padStart(3, "0");
    return `${hh}:${mm}:${ss}.${ms}`;
  };
  const wrap = (orig: (...args: unknown[]) => void) => {
    return (...args: unknown[]): void => orig(`[${formatTime()}]`, ...args);
  };

  console.log = wrap(console.log.bind(console));

  console.warn = wrap(console.warn.bind(console));

  console.error = wrap(console.error.bind(console));

  console.info = wrap(console.info.bind(console));
}
import { NavigationContainer, DefaultTheme } from "@react-navigation/native";

const transparentNavTheme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: "transparent" },
};
import { SafeAreaProvider, initialWindowMetrics } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { GoogleSignin } from "@react-native-google-signin/google-signin";
import { reducerWrapper, defaultOnActions, getInitialState, getIdbKey, IAction } from "./ducks/reducer";
import { useThunkReducer } from "./utils/useThunkReducer";
import { AppEnv_build } from "./utils/appEnv";
import {
  Subscriptions_cleanupOutdatedAppleReceipts,
  Subscriptions_cleanupOutdatedGooglePurchaseTokens,
  Subscriptions_hasSubscription,
} from "./utils/subscriptions";
import { Progress_getCurrentProgress, Progress_lbProgress } from "./models/progress";
import { DesiredHeartRateWorkout_fromProgress } from "./models/desiredHeartRateWorkout";
import { NativeEffects_apply } from "./models/nativeEffects";
import { lg } from "./utils/posthog";
import { EventManager_initTelemetry } from "./utils/eventManager";
import { WatchStorageFilter_filterJson } from "./utils/watchStorageFilter";
import { AdminDebug_isDebugAccountId } from "./models/adminDebug";
import { IWatchAuthSource, WatchAuthHandoff_accountId, WatchAuthHandoff_decide } from "./utils/watchAuthHandoff";
import { IAuthToken } from "./utils/keychain";
import { lb } from "lens-shmens";
import { updateState } from "./models/state";
import { TourConfigs_findTourId, TourConfigs_imagesForCurrentScreen } from "./components/tour/tourConfigs";
import { ImagePreloader_preload } from "./utils/imagePreloader";
import { RestTimer } from "./components/restTimer";
import { AgeGateRoot } from "./components/ageGateRoot";
import { IAgeGateAttribution } from "./models/ageGate";
import { IScreen } from "./models/screen";
import { IEnv, IState } from "./models/state";
import { StateContext } from "./navigation/StateContext";
import { TrackedStateProvider } from "./navigation/TrackedStateContext";
import { ModalStateProvider } from "./navigation/ModalStateContext";
import { ClickTrackingContext } from "./utils/clickTracking";
import { ActiveSheetHeightProvider } from "./navigation/ActiveSheetHeightContext";
import { CustomKeyboardProvider } from "./navigation/CustomKeyboardContext";
import { SheetBackdropProvider } from "./navigation/SheetBackdropContext";
import { AppNavigator } from "./navigation/AppNavigator";
import { navigationRef } from "./navigation/navigationRef";
import { ScreenRemovalCleanup_subscribe } from "./navigation/screenRemovalCleanup";
import { navigateToModal } from "./navigation/navigationService";
import { FollowInviteLink_token } from "./models/followInviteLink";
import { OpenFollowInvite_open } from "./navigation/openFollowInvite";
import { OpenNotification_open } from "./navigation/openNotification";
import { getCurrentScreenData } from "./navigation/navigationService";
import { IndexedDBUtils_initializeForSafari } from "./utils/indexeddb";
import { DeviceId_get } from "./utils/deviceId";
import { Persistence } from "./utils/persistence";
import { useAppliedTheme } from "./utils/appliedTheme";
import { Theme_apply } from "./utils/theme";
import { TextSize_apply, TextSize_resolve, useAppliedTextSize } from "./utils/textSize";
import { AppContext } from "./components/appContext";
import { ActionSheetHost } from "./components/actionSheetHost";
import { PromptHost } from "./components/promptHost";
import { Toast } from "./components/toast";
import { useOnloadModals } from "./navigation/useOnloadModals";
import { SystemBars } from "react-native-edge-to-edge";
import { activateKeepAwake, deactivateKeepAwake } from "@sayem314/react-native-keep-awake";
import { ImportExporter_handleUniversalLink } from "./lib/importexporter";
import {
  Thunk_fetchInitial,
  Thunk_sync2,
  Thunk_syncOnBoot,
  Thunk_syncHealthKit,
  Thunk_iapFetchProducts,
  Thunk_iapRestoreOnStartup,
  Thunk_iapHandlePurchase,
  Thunk_iapHandlePurchaseError,
  Thunk_completeSetExternal,
  Thunk_updateTimer,
  Thunk_recordSetTimer,
  Thunk_checkSetTimer,
  Thunk_startSetTimerWork,
  Thunk_refreshLiveActivity,
  Thunk_handleWatchStorageMerge,
  Thunk_postevent,
  Thunk_debugTestLogin,
} from "./ducks/thunks";
import { PushRegistration_identityOf } from "./utils/pushRegistration";
import { History_getHomeAggregates } from "./models/history";
import { Rm1Formula_fromSettings } from "./models/rm1Formula";
import { PerfLongTasks_start } from "./utils/perfLongTasks";
import { usePerfFrameSampling, PerfFrameSampler_flush } from "./utils/perfFrameCallback";
import { PerfNavTracker_handleStateChange } from "./utils/perfNavTracker";
import { PerfEnabled_tier1 } from "./utils/perfEnabled";
import {
  PerfScorecard_recordFrameWindow,
  PerfScorecard_onScreenChange,
  PerfScorecard_flush,
  PerfScorecard_setContextProvider,
} from "./utils/perfScorecard";

GoogleSignin.configure({
  webClientId: "944666871420-p8kv124sgte8o0p6ev2ah6npudsl7e4f.apps.googleusercontent.com",
  iosClientId: "944666871420-of5rtcpja10vsp2jbe5m6amob7u5qvjq.apps.googleusercontent.com",
  offlineAccess: false,
});

const watchAuthEvents: Record<IWatchAuthSource, { stale: string; readFail: string }> = {
  startup: { stale: "ls-keychain-stale-on-startup", readFail: "ls-keychain-get-auth-fail-startup" },
  request: { stale: "ls-keychain-stale-on-request", readFail: "ls-keychain-get-auth-fail" },
};

function handOffWatchAuth(env: IEnv, getState: () => IState, source: IWatchAuthSource): void {
  const apply = (auth: IAuthToken | undefined): void => {
    const state = getState();
    const accountId = WatchAuthHandoff_accountId(state.user, state.storage);
    const decision = WatchAuthHandoff_decide(auth, accountId, source);
    if (decision.kind === "send") {
      env.watch.sendAuthToWatch(decision.auth);
    } else if (decision.kind === "clearWatch") {
      lg(watchAuthEvents[source].stale, { storedUserId: decision.storedUserId, currentUserId: accountId || "" });
      env.watch.sendClearAuthToWatch();
    } else if (decision.kind === "sendNoAuth") {
      env.watch.sendNoAuthToWatch();
    }
  };
  env.keychain
    .getAuthToken()
    .then(apply)
    .catch((e) => {
      lg(watchAuthEvents[source].readFail, { error: e instanceof Error ? e.message : String(e) });
      apply(undefined);
    });
}

export function AppRoot(props: {
  initialState: IState;
  env: IEnv;
  attribution: IAgeGateAttribution;
}): React.JSX.Element {
  const env = props.env;
  const persistence = env.persistence;
  const service = env.service;
  const reducer = useMemo(
    () => reducerWrapper(true, persistence, (effects) => NativeEffects_apply(env, effects)),
    [persistence, env]
  );
  const onActions = useMemo(() => defaultOnActions(env), [env]);
  const [state, dispatch] = useThunkReducer<IState, IAction, IEnv>(reducer, props.initialState, env, onActions);
  const stateRef = useRef(state);
  stateRef.current = state;
  // Route key (not name) so same-screen setParams doesn't fragment one visit into many perf_screen
  // events; name is kept separately to label the outgoing screen's partial frame window.
  const lastRouteKeyRef = useRef<string | undefined>(undefined);
  const lastScreenNameRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    dispatch(Thunk_syncOnBoot());
    dispatch(Thunk_fetchInitial());
    dispatch(Thunk_syncHealthKit());
    const userId = stateRef.current.user?.id || stateRef.current.storage.tempUserId;
    Subscriptions_cleanupOutdatedAppleReceipts(dispatch, userId, service, stateRef.current.storage.subscription);
    Subscriptions_cleanupOutdatedGooglePurchaseTokens(dispatch, userId, service, stateRef.current.storage.subscription);
  }, []);

  useEffect(() => {
    return ScreenRemovalCleanup_subscribe(dispatch);
  }, []);

  const {
    workoutId: heartRateWorkoutId,
    status: heartRateWorkoutStatus,
    expectWatch: heartRateExpectWatch,
  } = DesiredHeartRateWorkout_fromProgress(
    Progress_getCurrentProgress(state),
    Subscriptions_hasSubscription(state.storage.subscription)
  );
  useEffect(() => {
    env.mirroring.setDesiredWorkout({
      workoutId: heartRateWorkoutId,
      status: heartRateWorkoutStatus,
      expectWatch: heartRateExpectWatch,
    });
  }, [env, heartRateWorkoutId, heartRateWorkoutStatus, heartRateExpectWatch]);

  useEffect(() => {
    return env.push?.start({
      identity: PushRegistration_identityOf(stateRef.current),
      getLocalOriginalId: () => stateRef.current.storage.originalId,
      onSync: (done) => {
        dispatch(Thunk_sync2({ force: true, cb: done }));
      },
      onNotificationTap: (data) => {
        dispatch(Thunk_sync2({ force: true }));
        OpenNotification_open(data, () => stateRef.current.user?.id ?? stateRef.current.storage.tempUserId, dispatch);
      },
      onNotificationReceived: () => {
        dispatch(Thunk_sync2({ force: true }));
      },
    });
  }, [env]);

  useEffect(() => {
    if (__DEV__) {
      // setTimeout so a CDP-eval caller returns before the heavy login work saturates the JS
      // thread — evaluating it inline can segfault Hermes' debugger VM
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (globalThis as any).debugLogin = (apiKey?: string) =>
        new Promise((resolve) => setTimeout(() => dispatch(Thunk_debugTestLogin(apiKey, resolve)), 0));
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (globalThis as any).debugDispatch = dispatch;
    }
  }, []);

  useEffect(() => {
    return PerfLongTasks_start(() => getCurrentScreenData()?.name);
  }, []);

  usePerfFrameSampling(PerfEnabled_tier1(), () => getCurrentScreenData()?.name, PerfScorecard_recordFrameWindow);

  useEffect(() => {
    PerfScorecard_setContextProvider(() => ({
      history_record_count: stateRef.current.storage.history.length,
      program_count: stateRef.current.storage.programs.length,
    }));
  }, []);

  // Warm the home aggregates cache during idle time so the first visit of Home is fast.
  // Re-runs when history or settings change to keep the cache fresh.
  useEffect(() => {
    const history = state.storage.history;
    const settings = state.storage.settings;
    if (history.length === 0) {
      return undefined;
    }
    const handle = InteractionManager.runAfterInteractions(() => {
      History_getHomeAggregates(history, !!settings.startWeekFromMonday, Rm1Formula_fromSettings(settings));
    });
    return () => handle.cancel();
  }, [state.storage.history, state.storage.settings]);

  useEffect(() => {
    if (state.storage.settings.alwaysOnDisplay) {
      activateKeepAwake();
    } else {
      deactivateKeepAwake();
    }
  }, [state.storage.settings.alwaysOnDisplay]);

  useEffect(() => {
    return () => env.queue.abortAll();
  }, [env]);

  const attribution = props.attribution;
  useEffect(() => {
    if (attribution === "pending") {
      return undefined;
    }
    // A debug sandbox must not register the target-derived id with native analytics/attribution.
    if (attribution === "denied" || AdminDebug_isDebugAccountId(stateRef.current.storage.tempUserId)) {
      Analytics_disable();
      return undefined;
    }
    return Analytics_initialize({
      userId: stateRef.current.user?.id ?? stateRef.current.storage.tempUserId,
      onAttribution: (data) => {
        if (data.isOrganic) {
          return;
        }
        const referrer = `${data.mediaSource}_${data.campaign}`;
        if (stateRef.current.storage.referrer === referrer) {
          return;
        }
        updateState(dispatch, [lb<IState>().p("storage").p("referrer").record(referrer)], "Set Referrer");
      },
      onLandingPage: (landingPage) => {
        if (stateRef.current.storage.landingPage) {
          return;
        }
        updateState(dispatch, [lb<IState>().p("storage").p("landingPage").record(landingPage)], "Set Landing Page");
      },
    });
  }, [dispatch, attribution]);

  // In a debug sandbox keep all native identity (AppsFlyer, Rollbar person, EventManager telemetry)
  // anonymous - the target-derived id must never leave the device. The `if (!personId) return`
  // guards in the effects below then skip every identity-emitting path.
  const isDebugSandbox = AdminDebug_isDebugAccountId(state.storage.tempUserId);
  const personId = isDebugSandbox ? undefined : (state.user?.id ?? state.storage.tempUserId);
  const personEmail = state.user && !isDebugSandbox ? state.storage.email : undefined;
  useEffect(() => {
    if (!personId) {
      return;
    }
    Analytics_setUserId(personId);
    Rollbar.configure(RollbarUtils_config({ person: { id: personId, email: personEmail } }));
  }, [personId, personEmail]);

  useEffect(() => {
    // EventManager_initTelemetry is one-shot, so the callback must resolve identity from current
    // state at event time rather than closing over personId - otherwise a session that later enters
    // a debug sandbox keeps emitting telemetry under the stale (admin) identity.
    EventManager_initTelemetry((event) => {
      const current = stateRef.current;
      if (AdminDebug_isDebugAccountId(current.storage.tempUserId)) {
        return;
      }
      const currentPersonId = current.user?.id ?? current.storage.tempUserId;
      if (!currentPersonId) {
        return;
      }
      lg(event.name, event.extra, undefined, currentPersonId, event.timestamp);
    });
  }, []);

  useEffect(() => {
    const handleLink = (url: string | null): void => {
      if (!url) {
        return;
      }
      const followInviteToken = FollowInviteLink_token(url);
      if (followInviteToken != null) {
        OpenFollowInvite_open(followInviteToken);
        return;
      }
      let parsed: URL;
      try {
        parsed = new URL(url);
      } catch {
        return;
      }
      const isLiftosaurHost = parsed.host === "liftosaur.com" || parsed.host === "www.liftosaur.com";
      if (!isLiftosaurHost) {
        return;
      }
      const isImportPath =
        (parsed.pathname === "/program" && parsed.searchParams.has("data")) || parsed.pathname.startsWith("/p/");
      if (!isImportPath) {
        return;
      }
      ImportExporter_handleUniversalLink(dispatch, url, fetch).catch(() => undefined);
    };
    Linking.getInitialURL()
      .then(handleLink)
      .catch(() => undefined);
    const sub = Linking.addEventListener("url", ({ url }) => handleLink(url));
    return () => sub.remove();
  }, [dispatch]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (next) => {
      if (next === "active") {
        dispatch(Thunk_postevent("wake"));
        env.queue.clearStaleOperations();
        dispatch(Thunk_sync2({ force: true }));
        env.push?.setIdentity(PushRegistration_identityOf(stateRef.current));
        dispatch(Thunk_syncHealthKit());
        // JS is suspended while backgrounded, so a set timer can overrun its target unprocessed. On wake,
        // catch the model up (auto-complete the timed set, backdating the rest it starts), then re-push the
        // live activity — it can't advance itself while suspended, so this is its source of truth.
        dispatch(Thunk_checkSetTimer());
        dispatch(Thunk_refreshLiveActivity());
      } else if (next === "background") {
        dispatch(Thunk_postevent("sleep"));
        env.queue.abortAll();
        PerfFrameSampler_flush();
        PerfScorecard_flush();
      }
    });
    return () => sub.remove();
  }, [dispatch, env]);

  useEffect(() => {
    const iap = env.iap;
    if (!iap) {
      return;
    }
    const unsubPurchase = iap.onPurchaseUpdated((purchase) => {
      dispatch(Thunk_iapHandlePurchase(purchase));
    });
    const unsubError = iap.onPurchaseError((error) => {
      dispatch(Thunk_iapHandlePurchaseError(error));
    });
    let cancelled = false;
    (async () => {
      try {
        await iap.initConnection();
      } catch (e) {
        console.warn("IAP initConnection failed", e);
        return;
      }
      if (!cancelled) {
        dispatch(Thunk_iapFetchProducts());
        dispatch(Thunk_iapRestoreOnStartup());
      }
    })().catch(() => {});
    return () => {
      cancelled = true;
      unsubPurchase();
      unsubError();
      iap.endConnection().catch((e) => console.warn("IAP endConnection failed", e));
    };
  }, [env, dispatch]);

  useEffect(() => {
    // Android's AlarmManager receiver plays the timer sound itself in both foreground and background,
    // so the in-app sound must be suppressed to avoid a double chirp. On iOS the scheduled notification
    // is silent in the foreground (no willPresent), so the in-app sound is the only foreground cue and
    // must NOT be suppressed.
    if (Platform.OS !== "android") {
      return;
    }
    return env.timer.subscribeOnScheduled(() => {
      if (Progress_getCurrentProgress(stateRef.current)?.ui) {
        updateState(
          dispatch,
          [Progress_lbProgress().pi("ui", {}).p("nativeNotificationScheduled").record(true)],
          "Set native notification scheduled"
        );
      }
    });
  }, [dispatch, env]);

  useEffect(() => {
    // Never mirror a debug sandbox to the paired watch - that would copy the target user's
    // data onto the admin's physical device and persist it there.
    if (AdminDebug_isDebugAccountId(state.storage.tempUserId)) {
      return;
    }
    if (!env.watch.hasWatchApp()) {
      return;
    }
    const filtered = WatchStorageFilter_filterJson(state.storage);
    env.watch.sendStorageToWatch(filtered);
  }, [state.storage, env]);

  useEffect(() => {
    return env.watch.subscribeToWatchEvents((event) => {
      if (event.type === "watchStorageMerge" && event.storage) {
        dispatch(Thunk_handleWatchStorageMerge(event.storage, !!event.isLiveActivity));
      } else if (event.type === "liveActivityStorage" && event.storage) {
        dispatch(Thunk_handleWatchStorageMerge(event.storage, true));
      } else if (event.type === "endWorkout") {
        // Swift already ended the live activity, timer and reminder for this event. Only this call clears
        // the reminder duration the workout bridge holds, which the AppState listener would otherwise reuse.
        env.workout.discardWorkout();
      } else if (event.type === "requestStorage") {
        if (!AdminDebug_isDebugAccountId(stateRef.current.storage.tempUserId)) {
          const filtered = WatchStorageFilter_filterJson(stateRef.current.storage);
          env.watch.sendStorageToWatch(filtered);
        }
      } else if (event.type === "requestAuth") {
        handOffWatchAuth(env, () => stateRef.current, "request");
      }
    });
  }, [dispatch, env]);

  useEffect(() => {
    handOffWatchAuth(env, () => stateRef.current, "startup");
  }, [env]);

  useEffect(() => {
    return env.workout.subscribeToLiveActivityActions((event) => {
      const entryIndex = event.entryIndex ?? 0;
      const setIndex = event.setIndex ?? 0;
      if (event.action === "completeSet") {
        const progress = stateRef.current.storage.progress[0];
        const restTimer = progress?.timer ?? 0;
        const restTimerSince = progress?.timerSince ?? 0;
        dispatch(Thunk_completeSetExternal(entryIndex, setIndex, restTimer, restTimerSince));
      } else if (event.action === "addRestTime") {
        const progress = stateRef.current.storage.progress[0];
        if (progress == null) {
          return;
        }
        const { timer, timerSince } = progress;
        if (timer == null || timerSince == null) {
          return;
        }
        const addSeconds = event.addSeconds ?? 0;
        dispatch(Thunk_updateTimer(Math.max(0, timer + addSeconds), entryIndex, setIndex, false));
      } else if (event.action === "recordSetTimer") {
        dispatch(Thunk_recordSetTimer(entryIndex, setIndex, !!event.keepTiming, event.elapsedSeconds, event.phaseId));
      } else if (event.action === "startSetTimerWork") {
        dispatch(
          Thunk_startSetTimerWork({
            entryIndex,
            setIndex,
            tappedAt: event.tappedAt,
            countdownStartedAt: event.getReadySince,
            phaseId: event.phaseId,
          })
        );
      } else if (event.action === "checkSetTimer") {
        // A native task fired at the set timer's target (the app is alive but JS timers were throttled):
        // run the same reconcile the in-app poll does. Thunk_checkSetTimer re-pushes the live activity
        // itself when it advances, so no separate refresh is needed here.
        dispatch(Thunk_checkSetTimer());
      }
    });
  }, [dispatch]);

  const initialScreen = props.initialState.storage.currentProgramId ? "main" : "first";

  const [currentScreenName, setCurrentScreenName] = useState<IScreen | undefined>(undefined);
  const [isNavReady, setIsNavReady] = useState(false);

  useEffect(() => {
    if (!isNavReady) {
      return;
    }
    if (state.tour) {
      navigateToModal("tourModal");
    }
  }, [isNavReady, state.tour]);

  const showCorruptedState = state.errors.corruptedstorage != null;
  const prevShowCorruptedState = useRef(false);
  useEffect(() => {
    if (!isNavReady) {
      return;
    }
    if (showCorruptedState && !prevShowCorruptedState.current) {
      navigateToModal("corruptedStateModal");
    }
    prevShowCorruptedState.current = showCorruptedState;
  }, [isNavReady, showCorruptedState]);

  const loginConflictRequest = state.loginConflictRequest;
  useEffect(() => {
    if (isNavReady && loginConflictRequest != null) {
      navigateToModal("loginConflictModal");
    }
  }, [isNavReady, loginConflictRequest]);

  useOnloadModals(state, dispatch, isNavReady);
  useAppliedTextSize(state.storage.settings);
  useAppliedTheme(state.storage.settings);

  useEffect(() => {
    if (!isNavReady || !currentScreenName) {
      return;
    }
    const tourId = TourConfigs_findTourId(stateRef.current, true);
    if (tourId && tourId !== stateRef.current.tour?.id) {
      updateState(
        dispatch,
        [lb<IState>().p("tour").record({ id: tourId, enforced: false, screenData: getCurrentScreenData() })],
        "Auto-start a tour"
      );
    }
  }, [isNavReady, currentScreenName, dispatch]);

  useEffect(() => {
    if (!isNavReady || !currentScreenName) {
      return;
    }
    for (const path of TourConfigs_imagesForCurrentScreen(stateRef.current)) {
      ImagePreloader_preload(path);
    }
  }, [isNavReady, currentScreenName]);
  const progress = Progress_getCurrentProgress(state);
  const screensWithoutTimer: IScreen[] = ["subscription"];

  return (
    <AppContext.Provider value={{ service, isApp: true, heartRate: env.heartRate }}>
      <StateContext.Provider value={{ state, dispatch }}>
        <TrackedStateProvider state={state} dispatch={dispatch}>
          <ClickTrackingContext.Provider value={dispatch}>
            <ModalStateProvider>
              <ActiveSheetHeightProvider>
                <SheetBackdropProvider>
                  <CustomKeyboardProvider>
                    <SystemBars style="auto" />
                    <NavigationContainer
                      ref={navigationRef}
                      theme={transparentNavTheme}
                      onStateChange={() => {
                        const route = navigationRef.getCurrentRoute();
                        setCurrentScreenName(route?.name as IScreen | undefined);
                        PerfNavTracker_handleStateChange(route?.name);
                        if (route?.key !== lastRouteKeyRef.current) {
                          PerfFrameSampler_flush(lastScreenNameRef.current);
                          PerfScorecard_onScreenChange(route?.name);
                          lastRouteKeyRef.current = route?.key;
                          lastScreenNameRef.current = route?.name;
                        }
                      }}
                      onReady={() => {
                        const route = navigationRef.getCurrentRoute();
                        setCurrentScreenName(route?.name as IScreen | undefined);
                        setIsNavReady(true);
                        PerfNavTracker_handleStateChange(route?.name);
                        if (route?.key !== lastRouteKeyRef.current) {
                          PerfFrameSampler_flush(lastScreenNameRef.current);
                          PerfScorecard_onScreenChange(route?.name);
                          lastRouteKeyRef.current = route?.key;
                          lastScreenNameRef.current = route?.name;
                        }
                      }}
                    >
                      <AppNavigator initialScreen={initialScreen} />
                    </NavigationContainer>
                    {progress && currentScreenName && screensWithoutTimer.indexOf(currentScreenName) === -1 && (
                      <RestTimer
                        progress={progress}
                        dispatch={dispatch}
                        settings={state.storage.settings}
                        subscription={state.storage.subscription}
                      />
                    )}
                    <ActionSheetHost />
                    <PromptHost />
                    <Toast toast={state.toast} dispatch={dispatch} />
                  </CustomKeyboardProvider>
                </SheetBackdropProvider>
              </ActiveSheetHeightProvider>
            </ModalStateProvider>
          </ClickTrackingContext.Provider>
        </TrackedStateProvider>
      </StateContext.Provider>
    </AppContext.Provider>
  );
}

function AppLoader(props: { env: IEnv; attribution: IAgeGateAttribution }): React.JSX.Element {
  const [initialState, setInitialState] = useState<IState | null>(null);
  const persistence = props.env.persistence;

  useEffect(() => {
    async function load(): Promise<void> {
      await IndexedDBUtils_initializeForSafari();
      const key = await getIdbKey();
      const localStorage = await persistence.load(key);
      const url = new URL(`${__HOST__}/app/`);
      const deviceId = await DeviceId_get();
      const state = await getInitialState(fetch, { localStorage, url, deviceId });
      Theme_apply(state.storage.settings.theme);
      TextSize_apply(TextSize_resolve(state.storage.settings));
      if (state.storage.history.length > 0) {
        History_getHomeAggregates(
          state.storage.history,
          !!state.storage.settings.startWeekFromMonday,
          Rm1Formula_fromSettings(state.storage.settings)
        );
      }
      setInitialState(state);
    }
    load();
  }, [persistence]);

  if (!initialState) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }
  return <AppRoot initialState={initialState} env={props.env} attribution={props.attribution} />;
}

export function App(): React.JSX.Element {
  const [persistence] = useState(() => new Persistence());
  const [env] = useState(() => AppEnv_build(persistence));

  useEffect(() => {
    Ota_init(!!rollbarToken);
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <AgeGateRoot env={env}>{(attribution) => <AppLoader env={env} attribution={attribution} />}</AgeGateRoot>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
