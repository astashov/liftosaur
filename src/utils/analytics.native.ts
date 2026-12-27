import { Platform } from "react-native";
import appsFlyer, { ConversionData } from "react-native-appsflyer";
import { createMMKV } from "react-native-mmkv";
import { IAttributionData } from "../models/state";
import {
  AnalyticsLifecycle_canSetIdentity,
  AnalyticsLifecycle_canTrack,
  AnalyticsLifecycle_disable,
  AnalyticsLifecycle_initial,
  AnalyticsLifecycle_initialize,
  AnalyticsLifecycle_purchase,
  AnalyticsLifecycle_started,
} from "../models/analyticsLifecycle";

const APPSFLYER_DEV_KEY = "7WaUEAvZKS2HaM3Nmtt5B4";
const APPLE_APP_ID = "1661880849";

const TRACKED_PURCHASES_KEY = "trackedPurchaseTransactionIds";
const TRACKED_PURCHASES_MAX = 500;
// Wide enough that renewals/trial conversions delivered on the user's next app open still count
// (transactions billed in background arrive with their original date), narrow enough that a
// restore on a fresh install can only replay the last month, once.
const STALE_PURCHASE_MS = 30 * 24 * 60 * 60 * 1000;

export interface IAnalyticsPurchaseEvent {
  productId: string;
  price: number;
  currency: string;
  transactionId?: string;
  transactionDate?: number;
}

export interface IAnalyticsInitOptions {
  userId?: string;
  onAttribution: (data: IAttributionData) => void;
  onLandingPage?: (landingPage: string) => void;
}

let lifecycle = AnalyticsLifecycle_initial<IAnalyticsPurchaseEvent>();

// On a deferred deep link (first install) AppsFlyer only delivers deep_link_value/deep_link_sub1, not
// media_source/campaign. We put the bare page id in deep_link_value and the type in deep_link_sub1 (see
// Platform_landingPageParams); reconstruct the path here so it matches the web-cookie landing format.
function landingPageFromDeepLink(data: Record<string, unknown>): string | undefined {
  const value = typeof data.deep_link_value === "string" ? data.deep_link_value : undefined;
  if (!value) {
    return undefined;
  }
  const type = typeof data.deep_link_sub1 === "string" ? data.deep_link_sub1 : undefined;
  if (type === "program") {
    return `/programs/${value}`;
  }
  if (type === "exercise") {
    return `/exercises/${value}`;
  }
  return `/${value}`;
}

export function Analytics_initialize(opts: IAnalyticsInitOptions): () => void {
  const init = AnalyticsLifecycle_initialize(lifecycle);
  lifecycle = init.lifecycle;
  if (!init.start) {
    return () => undefined;
  }

  const unsubscribe = appsFlyer.onInstallConversionData((raw: ConversionData) => {
    if (raw?.status !== "success" || !raw.data) {
      return;
    }
    const status = typeof raw.data.af_status === "string" ? raw.data.af_status : "";
    opts.onAttribution({
      isOrganic: status === "Organic",
      mediaSource: typeof raw.data.media_source === "string" ? raw.data.media_source : "",
      campaign: typeof raw.data.campaign === "string" ? raw.data.campaign : "",
      adSet: typeof raw.data.af_adset === "string" ? raw.data.af_adset : "",
      ad: typeof raw.data.af_ad === "string" ? raw.data.af_ad : "",
    });
  });

  // Must be registered before initSdk so the first (deferred) deep link isn't missed.
  const deepLinkCanceller = appsFlyer.onDeepLink((res) => {
    if (!res || res.deepLinkStatus === "NOT_FOUND" || !res.data) {
      return;
    }
    const landingPage = landingPageFromDeepLink(res.data as unknown as Record<string, unknown>);
    if (landingPage && opts.onLandingPage) {
      opts.onLandingPage(landingPage);
    }
  });

  if (opts.userId) {
    appsFlyer.setCustomerUserId(opts.userId, () => undefined);
  }

  // AppsFlyer keeps stop(true) across launches, so a launch after Analytics_disable must clear it.
  appsFlyer.stop(false, () => undefined);
  appsFlyer.initSdk(
    {
      devKey: APPSFLYER_DEV_KEY,
      appId: APPLE_APP_ID,
      isDebug: false,
      onInstallConversionDataListener: true,
      onDeepLinkListener: true,
      manualStart: true,
    },
    () => {
      const started = AnalyticsLifecycle_started(lifecycle);
      lifecycle = started.lifecycle;
      if (!started.startSdk) {
        return;
      }
      appsFlyer.startSdk();
      for (const purchase of started.flush) {
        sendPurchase(purchase);
      }
    },
    () => undefined
  );

  return () => {
    unsubscribe();
    deepLinkCanceller();
    Analytics_disable();
  };
}

export function Analytics_disable(): void {
  const disabled = AnalyticsLifecycle_disable(lifecycle);
  lifecycle = disabled.lifecycle;
  if (disabled.stopSdk) {
    appsFlyer.stop(true, () => undefined);
  }
}

export function Analytics_setUserId(userId: string): void {
  if (!AnalyticsLifecycle_canSetIdentity(lifecycle)) {
    return;
  }
  appsFlyer.setCustomerUserId(userId, () => undefined);
}

export function Analytics_trackFinishWorkout(): void {
  if (!AnalyticsLifecycle_canTrack(lifecycle)) {
    return;
  }
  appsFlyer.logEvent("af_add_to_cart", {}).catch(() => undefined);
}

export function Analytics_trackSignUp(): void {
  if (!AnalyticsLifecycle_canTrack(lifecycle)) {
    return;
  }
  appsFlyer.logEvent("af_complete_registration", {}).catch(() => undefined);
}

function getTrackedPurchaseIds(): string[] {
  try {
    const mmkv = createMMKV({ id: "liftosaur.analytics" });
    return JSON.parse(mmkv.getString(TRACKED_PURCHASES_KEY) ?? "[]");
  } catch {
    return [];
  }
}

function markPurchaseTracked(transactionId: string): void {
  const tracked = getTrackedPurchaseIds();
  if (!tracked.includes(transactionId)) {
    const mmkv = createMMKV({ id: "liftosaur.analytics" });
    mmkv.set(TRACKED_PURCHASES_KEY, JSON.stringify([transactionId, ...tracked].slice(0, TRACKED_PURCHASES_MAX)));
  }
}

export function Analytics_trackPurchase(event: IAnalyticsPurchaseEvent): void {
  const result = AnalyticsLifecycle_purchase(lifecycle, event);
  lifecycle = result.lifecycle;
  if (result.send) {
    sendPurchase(event);
  }
}

function sendPurchase(event: IAnalyticsPurchaseEvent): void {
  // StoreKit re-delivers transactions across launches and replays old ones on restore, so
  // dedup by transaction id (persisted - re-deliveries span sessions) and drop transactions
  // that happened long ago (restores on a fresh install arrive with an empty dedup store).
  if (event.transactionDate != null) {
    // Defensive seconds->ms normalization: a units mismatch would otherwise silently drop
    // every purchase event as stale (epoch seconds ~1.7e9, epoch ms ~1.7e12).
    const transactionDateMs = event.transactionDate < 1e12 ? event.transactionDate * 1000 : event.transactionDate;
    if (Date.now() - transactionDateMs > STALE_PURCHASE_MS) {
      return;
    }
  }
  if (event.transactionId && getTrackedPurchaseIds().includes(event.transactionId)) {
    return;
  }
  const contentType = event.productId.includes("lifetime") ? "one_time_purchase" : "subscription";
  appsFlyer
    .logEvent("af_purchase", {
      af_revenue: event.price,
      af_price: event.price,
      af_currency: event.currency,
      af_purchase_currency: event.currency,
      af_content_id: event.productId,
      af_content_type: contentType,
    })
    .then(() => {
      // Persist only after a successful send - a transaction marked tracked on a failed send
      // (e.g. SDK not started yet) would suppress all future re-delivery retries. Same-session
      // duplicate sends while this promise is in flight are guarded by the in-memory dedup in
      // iap.native.ts onPurchaseUpdated.
      if (event.transactionId) {
        markPurchaseTracked(event.transactionId);
      }
    })
    .catch(() => undefined);
}

export const Analytics_platform = Platform.OS;

export type { IAttributionData };
