import { Platform } from "react-native";
import {
  IStorage,
  IHistoryRecord,
  ISettings,
  IUnit,
  IMuscleGeneratorResponse,
  IPlannerProgramWeek,
  IAffiliateData,
  IWebEditorSettings,
  IDashboard,
  IStats,
} from "../types";
import { IAccount } from "../models/account";
import { IEither } from "../utils/types";
import { IFollowPermissions, IFollowRequest, IFollowsResponse } from "../models/follow";
import {
  IFriendProgramContext,
  IFriendProgramSummary,
  IProgramEditsForProgram,
  IProgramEditsResponse,
} from "../models/friendProgram";
import { IFeedResponse } from "../models/feedWorkout";
import { IReaction, IReactionSummary } from "../models/reactions";
import { IInboundSocial, IInboundSocialRequest } from "../models/inboundSocial";
import { UrlUtils_build } from "../utils/url";
import { SessionRenewal } from "../utils/sessionRenewal";
import { IStorageUpdate2 } from "../utils/sync";
import { IFieldVersion } from "../models/versionTracker/types";
import { IExportedProgram, IProgramIndexEntry } from "../models/program";
import { CollectionUtils_inGroupsOf, CollectionUtils_uniqBy } from "../utils/collection";
import { Encoder_encode, Encoder_decode } from "../utils/encoder";
import { IAppleOffer, IGoogleOffer } from "../models/state";
import type { ILoginConflictSummary, ILoginPhoneIds } from "../models/loginConflictSummary";
import {
  HistoryDelta_apply,
  HistoryDelta_missingIds,
  HistoryDelta_unresolvedIds,
  IHistoryDeltaLocal,
} from "../utils/historyDelta";
import { HistoryIds_MAX } from "../utils/historyIds";

export type IPostSyncHistory = { mode: "page" } | { mode: "none" } | { mode: "delta"; local: IHistoryDeltaLocal };

function Service_nativeClientHeaders(): Record<string, string> {
  if (Platform.OS === "ios") {
    return { "X-Client": "liftosaur-native-ios" };
  }
  if (Platform.OS === "android") {
    return { "X-Client": "liftosaur-native-android" };
  }
  return {};
}

export interface IServiceError {
  status?: number;
  message: string;
  body?: string;
}

export interface IProgramDetail {
  fullDescription: string;
  faq?: string;
  planner: {
    vtype: "planner";
    name: string;
    weeks: IPlannerProgramWeek[];
  };
}

export type ICheckLoginCredentials =
  | { provider: "google"; token: string; forceuseremail?: string }
  | { provider: "apple"; idToken: string }
  | { provider: "email"; email: string; password: string };

export type ICheckLoginResponse =
  | { status: "conflict"; email: string; summary: ILoginConflictSummary }
  | { status: "ok" }
  | { status: "unavailable" };

export type IEmailAuthResponse =
  | { type: "success"; response: IGetStorageResponse }
  | { type: "confirmation_sent" }
  | { type: "error"; error: string; providers?: string[] };

export interface IGetStorageResponse {
  email: string;
  storage: IStorage;
  user_id: string;
  is_new_user: boolean;
  key?: string;
  session?: string;
}

export type IPostSyncResponse =
  | {
      type: "dirty";
      storage: IStorage;
      email: string;
      user_id: string;
      key?: string;
      social?: IInboundSocial;
    }
  | {
      type: "clean";
      new_original_id: number;
      email: string;
      user_id: string;
      key?: string;
      social?: IInboundSocial;
    }
  | {
      type: "error";
      error: "account_mismatch";
      email: string;
      user_id: string;
      key?: string;
    }
  | {
      type: "error";
      error: string;
      key?: string;
    };

export type IPostStorageResponse =
  | {
      status: "success";
      newOriginalId: number;
    }
  | {
      status: "request";
      data: ("programs" | "history" | "stats")[];
    }
  | {
      status: "merged";
      storage: IStorage;
    };

type IRedeemCouponError =
  | "not_authorized"
  | "coupon_not_found"
  | "coupon_already_claimed"
  | "wrong_platform"
  | "coupon_disabled"
  | "unknown";

export interface IAiConvertResponse {
  program: string;
}

export type IEventPayload =
  | {
      type: "event";
      userId?: string;
      timestamp: number;
      name: string;
      isMobile?: boolean;
      iOSVersion?: number;
      androidVersion?: number;
      iOSOSVersion?: number;
      androidOSVersion?: number;
      deviceModel?: string;
      commithash: string;
      extra?: Record<string, string | number>;
    }
  | {
      type: "error";
      userId?: string;
      timestamp: number;
      message: string;
      stack: string;
      commithash: string;
      isMobile?: boolean;
      rollbar_id: string;
    }
  | {
      type: "safesnapshot";
      userId?: string;
      timestamp: number;
      storage_id: string;
      commithash: string;
      isMobile?: boolean;
      update: string;
    }
  | {
      type: "mergesnapshot";
      userId?: string;
      timestamp: number;
      storage_id: string;
      commithash: string;
      isMobile?: boolean;
      update: string;
    }
  | {
      type: "log";
      userId?: string;
      timestamp: number;
      action: string;
      detail?: string;
      affiliates?: Partial<Record<string, IAffiliateData>>;
      subscriptions: string[];
      referrer?: string;
      landingPage?: string;
      platform: { name: string; version?: string };
      commithash: string;
      isMobile?: boolean;
    };

const cachePromises: Partial<Record<string, Promise<{ result: boolean }>>> = {};

declare let __API_HOST__: string;
declare let __HOST__: string;
declare let __COMMIT_HASH__: string;

export interface IRecordResponse {
  history: IHistoryRecord[];
  record: IHistoryRecord;
  settings: ISettings;
}

export interface ISubscriptionServerDetails {
  type: "apple" | "google";
  product: string;
  isActive: boolean;
  expires: number;
  autoRenew?: boolean;
  // The product a queued plan switch will renew as, read authoritatively from Google
  // subscriptionsv2 `deferredItemReplacement` server-side. Empty when no switch is queued.
  pendingProduct?: string;
}

export interface IServiceAdminTarget {
  userId: string;
  adminKey: string;
}

export function Service_adminTarget(adminKey?: string, userId?: string): IServiceAdminTarget | undefined {
  return adminKey != null && userId != null ? { userId, adminKey } : undefined;
}

function Service_withAdminTarget(rawUrl: string, admin?: IServiceAdminTarget): string {
  if (admin == null) {
    return rawUrl;
  }
  const url = UrlUtils_build(rawUrl);
  url.searchParams.set("userid", admin.userId);
  url.searchParams.set("key", admin.adminKey);
  return url.toString();
}

export class Service {
  // Static, because every instance shares one cookie jar and the web account screen builds its own Service.
  private static readonly sessionRenewal = new SessionRenewal();
  public readonly client: Window["fetch"];

  constructor(client: Window["fetch"]) {
    this.client = client;
  }

  public async renewSession(): Promise<void> {
    await Service.sessionRenewal.renew((signal) => this.postRenewSession(signal));
  }

  private async postRenewSession(signal: AbortSignal): Promise<void> {
    await this.client(`${__API_HOST__}/api/session/renew`, {
      method: "POST",
      body: JSON.stringify({}),
      credentials: "include",
      signal,
    });
  }

  private changeAuth(url: string, options: RequestInit): Promise<Response> {
    return Service.sessionRenewal.changeAuth(() => this.client(url, options));
  }

  public async googleSignIn(
    token: string,
    id: string,
    args: { forcedUserEmail?: string }
  ): Promise<IGetStorageResponse> {
    const historylimit = 20;
    const body = JSON.stringify({
      token,
      id,
      forceuseremail: args.forcedUserEmail,
      historylimit,
    });
    const response = await this.changeAuth(`${__API_HOST__}/api/signin/google`, {
      method: "POST",
      body: body,
      credentials: "include",
      headers: Service_nativeClientHeaders(),
    });
    const json: IGetStorageResponse = await response.json();
    json.storage.history = await this.getAllHistoryRecords({
      alreadyFetchedHistory: json.storage.history,
      historyLimit: historylimit,
    });
    return {
      email: json.email,
      storage: json.storage,
      user_id: json.user_id,
      is_new_user: json.is_new_user,
      session: json.session,
    };
  }

  public async getAllHistoryRecords(args: {
    alreadyFetchedHistory?: IHistoryRecord[];
    historyLimit?: number;
    userId?: string;
    adminKey?: string;
  }): Promise<IHistoryRecord[]> {
    let history = args.alreadyFetchedHistory || [];
    let historyResponse: IHistoryRecord[] | undefined = undefined;
    let historyLimit = args.historyLimit || 20;
    while ((historyResponse || history).length > historyLimit - 1) {
      historyLimit = 100;
      historyResponse = await this.getHistory({
        after: history.length > 1 ? history[history.length - 2].id : undefined,
        limit: historyLimit,
        userId: args.userId,
        adminKey: args.adminKey,
      });
      if (historyResponse.length > 0) {
        history = [...history, ...historyResponse];
      } else {
        break;
      }
    }
    history = CollectionUtils_uniqBy(history, "id");
    return history;
  }

  public async getHistory(args: {
    after?: number;
    limit?: number;
    userId?: string;
    adminKey?: string;
  }): Promise<IHistoryRecord[]> {
    const url = UrlUtils_build(`${__API_HOST__}/api/history`);
    if (args.after) {
      url.searchParams.set("after", args.after.toString());
    }
    if (args.limit) {
      url.searchParams.set("limit", args.limit.toString());
    }
    if (args.userId != null && args.adminKey != null) {
      url.searchParams.set("userid", args.userId);
      url.searchParams.set("key", args.adminKey);
    }
    const response = await this.client(url.toString(), { credentials: "include" });
    const json: { history: IHistoryRecord[] } = await response.json();
    return json.history;
  }

  public async getHistoryByIds(ids: number[]): Promise<IHistoryRecord[]> {
    const chunks = CollectionUtils_inGroupsOf(HistoryIds_MAX, ids);
    const pages = await Promise.all(
      chunks.map(async (chunk) => {
        const url = UrlUtils_build(`${__API_HOST__}/api/history`);
        url.searchParams.set("ids", chunk.join(","));
        const response = await this.client(url.toString(), { credentials: "include" });
        if (response.status !== 200) {
          throw new Error(`Failed to fetch history records by ids: ${response.status}`);
        }
        const json: { history: IHistoryRecord[] } = await response.json();
        return json.history;
      })
    );
    return pages.flat();
  }

  public async checkLogin(
    credentials: ICheckLoginCredentials,
    id: string,
    phone: ILoginPhoneIds
  ): Promise<ICheckLoginResponse> {
    try {
      const response = await this.client(`${__API_HOST__}/api/checklogin`, {
        method: "POST",
        body: JSON.stringify({ ...credentials, id, phone }),
        credentials: "include",
        headers: Service_nativeClientHeaders(),
      });
      if (!response.ok) {
        return { status: "unavailable" };
      }
      const json: ICheckLoginResponse = await response.json();
      return json.status === "conflict" ? json : { status: "ok" };
    } catch (e) {
      return { status: "unavailable" };
    }
  }

  public async appleSignIn(code: string, idToken: string, id: string): Promise<IGetStorageResponse> {
    const historylimit = 20;
    const response = await this.changeAuth(`${__API_HOST__}/api/signin/apple`, {
      method: "POST",
      body: JSON.stringify({
        code,
        idToken,
        id,
        historylimit,
      }),
      credentials: "include",
      headers: Service_nativeClientHeaders(),
    });
    const json: IGetStorageResponse = await response.json();
    json.storage.history = await this.getAllHistoryRecords({
      alreadyFetchedHistory: json.storage.history,
      historyLimit: historylimit,
    });
    return {
      email: json.email,
      storage: json.storage,
      user_id: json.user_id,
      is_new_user: json.is_new_user,
      session: json.session,
    };
  }

  public async emailSignUp(email: string, password: string, id: string): Promise<IEmailAuthResponse> {
    return this.emailAuth(`${__API_HOST__}/api/signup/email`, { email, password, id });
  }

  public async emailSignIn(email: string, password: string, id: string): Promise<IEmailAuthResponse> {
    return this.emailAuth(`${__API_HOST__}/api/signin/email`, { email, password, id });
  }

  private async emailAuth(url: string, body: Record<string, string>): Promise<IEmailAuthResponse> {
    const historylimit = 20;
    let response: Response;
    let json: IGetStorageResponse & { status?: string; error?: string; providers?: string[] };
    try {
      response = await this.changeAuth(url, {
        method: "POST",
        body: JSON.stringify({ ...body, historylimit }),
        credentials: "include",
        headers: Service_nativeClientHeaders(),
      });
      json = await response.json();
    } catch (e) {
      return { type: "error", error: "network_error" };
    }
    if (!response.ok) {
      return { type: "error", error: json.error || "unknown_error", providers: json.providers };
    }
    if (json.status === "confirmation_sent") {
      return { type: "confirmation_sent" };
    }
    json.storage.history = await this.getAllHistoryRecords({
      alreadyFetchedHistory: json.storage.history,
      historyLimit: historylimit,
    });
    return {
      type: "success",
      response: {
        email: json.email,
        storage: json.storage,
        user_id: json.user_id,
        is_new_user: json.is_new_user,
        key: json.key,
        session: json.session,
      },
    };
  }

  public async forgotPassword(email: string): Promise<{ error?: string; providers?: string[] }> {
    try {
      const response = await this.client(`${__API_HOST__}/api/auth/forgotpassword`, {
        method: "POST",
        body: JSON.stringify({ email }),
        credentials: "include",
        headers: Service_nativeClientHeaders(),
      });
      if (response.ok) {
        return {};
      }
      const json = await response.json().catch(() => ({}));
      return { error: json.error || "unknown_error", providers: json.providers };
    } catch (e) {
      return { error: "network_error" };
    }
  }

  public async resetPassword(token: string, password: string): Promise<{ error?: string }> {
    try {
      const response = await this.client(`${__API_HOST__}/api/auth/resetpassword`, {
        method: "POST",
        body: JSON.stringify({ token, password }),
        credentials: "include",
        headers: Service_nativeClientHeaders(),
      });
      if (response.ok) {
        return {};
      }
      const json = await response.json().catch(() => ({}));
      return { error: json.error || "unknown_error" };
    } catch (e) {
      return { error: "network_error" };
    }
  }

  public async verifyEmail(token: string): Promise<{ error?: string }> {
    try {
      const response = await this.client(`${__API_HOST__}/api/auth/verifyemail`, {
        method: "POST",
        body: JSON.stringify({ token }),
        credentials: "include",
        headers: Service_nativeClientHeaders(),
      });
      if (response.ok) {
        return {};
      }
      const json = await response.json().catch(() => ({}));
      return { error: json.error || "unknown_error" };
    } catch (e) {
      return { error: "network_error" };
    }
  }

  public async changePassword(currentPassword: string | undefined, newPassword: string): Promise<string | undefined> {
    try {
      const response = await this.client(`${__API_HOST__}/api/auth/changepassword`, {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword }),
        credentials: "include",
        headers: Service_nativeClientHeaders(),
      });
      if (response.ok) {
        return undefined;
      }
      const json = await response.json().catch(() => ({}));
      return json.error || "unknown_error";
    } catch (e) {
      return "network_error";
    }
  }

  public async signout(): Promise<void> {
    await this.changeAuth(`${__API_HOST__}/api/signout`, {
      method: "POST",
      body: JSON.stringify({}),
      credentials: "include",
    });
  }

  public async refreshGoogleSubscription(
    userId: string,
    googlePurchaseToken: string
  ): Promise<ISubscriptionServerDetails | undefined> {
    // Re-verifies the live purchase token (which also rewrites the server's details row) and returns the
    // freshly-derived status incl. any queued deferred plan switch. Authorized by possession of the purchase
    // token, so no userId-based read. Deliberately uncached: each refresh must reflect live Play state.
    try {
      const url = UrlUtils_build(`${__API_HOST__}/api/verifygooglepurchasetoken`);
      const result = await this.client(url.toString(), {
        method: "POST",
        body: JSON.stringify({ googlePurchaseToken, userId }),
        credentials: "include",
      });
      if (result.status === 200) {
        const json = (await result.json()) as { subscription?: ISubscriptionServerDetails };
        return json.subscription;
      }
    } catch {
      // Network/parse failure: caller keeps its prior state rather than clearing the pending card.
    }
    return undefined;
  }

  public async getProgramRevisions(
    programId: string,
    admin?: IServiceAdminTarget
  ): Promise<IEither<string[], IServiceError>> {
    try {
      const url = Service_withAdminTarget(`${__API_HOST__}/api/programrevisions/${programId}`, admin);
      const result = await this.client(url, {
        method: "GET",
        credentials: "include",
      });
      if (result.ok) {
        const json = await result.json();
        return { success: true, data: json.data };
      } else {
        const body = await result.text().catch(() => "");
        return {
          success: false,
          error: { status: result.status, message: `http_error`, body: body.slice(0, 500) },
        };
      }
    } catch (e) {
      return { success: false, error: { message: e instanceof Error ? e.message : String(e) } };
    }
  }

  public async getProgramRevision(
    programId: string,
    revision: string,
    admin?: IServiceAdminTarget
  ): Promise<IEither<string, string>> {
    const url = Service_withAdminTarget(`${__API_HOST__}/api/programrevision/${programId}/${revision}`, admin);
    const result = await this.client(url, {
      method: "GET",
      credentials: "include",
    });
    if (result.ok) {
      const json = await result.json();
      return { success: true, data: json.text };
    } else {
      return { success: false, error: "error" };
    }
  }

  public async postSync(args: {
    storageUpdate: IStorageUpdate2;
    tempUserId: string | undefined;
    signal?: AbortSignal;
    deviceId?: string;
    history?: IPostSyncHistory;
    social?: IInboundSocialRequest;
  }): Promise<IPostSyncResponse> {
    const url = UrlUtils_build(`${__API_HOST__}/api/sync2`);
    if (args.tempUserId) {
      url.searchParams.set("tempuserid", args.tempUserId);
    }
    const body = JSON.stringify({
      storageUpdate: args.storageUpdate,
      timestamp: Date.now(),
      historylimit: 20,
      deviceId: args.deviceId,
      social: args.social,
    });
    const compressedBody = await Encoder_encode(body);
    const payload = JSON.stringify({ data: compressedBody });
    const result = await this.client(url.toString(), {
      method: "POST",
      body: payload,
      credentials: "include",
      signal: args.signal,
    });
    const json: IPostSyncResponse = await result.json();
    if (json.type === "dirty") {
      json.storage = await this.completeSyncHistory(json.storage, args.history || { mode: "page" });
    }
    return json;
  }

  private async completeSyncHistory(storage: IStorage, history: IPostSyncHistory): Promise<IStorage> {
    if (history.mode === "none") {
      return storage;
    }
    const missingIds =
      history.mode === "delta" ? HistoryDelta_missingIds(history.local, storage._versions, storage.history) : undefined;
    const fetched = missingIds != null && missingIds.length > 0 ? await this.getHistoryByIds(missingIds) : [];
    if (missingIds == null || HistoryDelta_unresolvedIds(missingIds, fetched).length > 0) {
      const full = await this.getAllHistoryRecords({ alreadyFetchedHistory: storage.history, historyLimit: 20 });
      return { ...storage, history: full };
    }
    return HistoryDelta_apply(storage, fetched);
  }

  public async createDebugSession(
    userId: string,
    adminKey: string
  ): Promise<{ session?: string; userId: string; email: string } | undefined> {
    const url = UrlUtils_build(`${__API_HOST__}/api/admin/debugsession`);
    url.searchParams.set("userid", userId);
    url.searchParams.set("key", adminKey);
    const response = await this.changeAuth(url.toString(), {
      method: "POST",
      body: JSON.stringify({}),
      credentials: "include",
    });
    if (response.status !== 200) {
      return undefined;
    }
    return response.json();
  }

  public async postSetupTestAccount(apiKey?: string, session?: string): Promise<{ apiKeyBound: boolean; key: string }> {
    const response = await this.client(`${__API_HOST__}/api/dev/setuptestaccount`, {
      method: "POST",
      body: JSON.stringify({ apiKey }),
      credentials: "include",
      headers: {
        ...Service_nativeClientHeaders(),
        ...(session ? { authorization: `Bearer ${session}` } : {}),
      },
    });
    const json: { data?: { apiKeyBound: boolean; key: string }; error?: string } = await response
      .json()
      .catch(() => ({}));
    if (response.status !== 200 || json.data == null) {
      throw new Error(`Test account setup failed (${response.status}): ${json.error || "unknown error"}`);
    }
    return json.data;
  }

  public async postDebug(id: string, state: string, meta: Record<string, string>): Promise<boolean> {
    try {
      const compressed = await Encoder_encode(JSON.stringify({ state, meta }));
      const response = await this.client(`${__API_HOST__}/api/debug`, {
        method: "POST",
        body: JSON.stringify({ id, data: compressed }),
        credentials: "include",
      });
      const json = await response.json();
      return json?.data === "ok";
    } catch (e) {
      return false;
    }
  }

  public async postClaimKey(userid: string): Promise<{ key: string; expires: number } | undefined> {
    const response = await this.client(`${__API_HOST__}/api/claimkey/${userid}`, {
      method: "POST",
      credentials: "include",
    });
    const json = await response.json();
    return json?.data?.claim;
  }

  public async checkAdminKey(adminKey: string): Promise<boolean> {
    const url = UrlUtils_build(`${__API_HOST__}/api/admin/check`);
    url.searchParams.set("key", adminKey);
    try {
      const response = await this.client(url.toString(), { credentials: "include" });
      return response.status === 200;
    } catch (_) {
      return false;
    }
  }

  public async postAddFreeUser(userid: string, adminKey: string): Promise<void> {
    const url = UrlUtils_build(`${__API_HOST__}/api/addfreeuser/${userid}`);
    url.searchParams.set("key", adminKey);
    await this.client(url.toString(), {
      method: "POST",
      credentials: "include",
    });
  }

  public async postSaveProgram(
    program: IExportedProgram,
    deviceId?: string,
    source?: string,
    base?: IFieldVersion
  ): Promise<IEither<{ id: string; plannerVersion?: IFieldVersion }, string>> {
    const url = UrlUtils_build(`${__API_HOST__}/api/program`);
    try {
      const response = await this.client(url.toString(), {
        method: "POST",
        body: JSON.stringify({ program, deviceId, source, base }),
        credentials: "include",
      });
      if (response.status === 200) {
        const json = await response.json();
        return { success: true, data: { id: json.data.id, plannerVersion: json.data.plannerVersion } };
      } else {
        const json = await response.json();
        return { success: false, error: json.error };
      }
    } catch (error) {
      const e = error as Error;
      return { success: false, error: e.message };
    }
  }

  public async postSaveSettings(args: {
    settings: IWebEditorSettings;
    deletedExerciseDataKeys: string[];
    deletedStarredExerciseKeys?: string[];
    deletedMuscleGroupKeys?: string[];
    version: string;
    deviceId?: string;
  }): Promise<IEither<undefined, string>> {
    const url = UrlUtils_build(`${__API_HOST__}/api/settings`);
    try {
      const response = await this.client(url.toString(), {
        method: "POST",
        body: JSON.stringify(args),
        credentials: "include",
      });
      if (response.status === 200) {
        return { success: true, data: undefined };
      } else {
        const json = await response.json();
        return { success: false, error: json.error };
      }
    } catch (error) {
      const e = error as Error;
      return { success: false, error: e.message };
    }
  }

  public async deleteProgram(id: string): Promise<IEither<string, string>> {
    const url = UrlUtils_build(`${__API_HOST__}/api/program/${id}`);
    try {
      const response = await this.client(url.toString(), {
        method: "DELETE",
        credentials: "include",
      });
      if (response.status === 200) {
        const json = await response.json();
        return { success: true, data: json.data.id };
      } else {
        const json = await response.json();
        return { success: false, error: json.error };
      }
    } catch (error) {
      const e = error as Error;
      return { success: false, error: e.message };
    }
  }

  private async dashboardRequest(
    path: string,
    method: "POST" | "DELETE",
    body?: Record<string, unknown>
  ): Promise<IEither<{ base?: IFieldVersion }, string>> {
    const url = UrlUtils_build(`${__API_HOST__}${path}`);
    try {
      const response = await this.client(url.toString(), {
        method,
        body: body != null ? JSON.stringify(body) : undefined,
        credentials: "include",
      });
      const json = await response.json();
      return response.status === 200
        ? { success: true, data: { base: json.data?.base } }
        : { success: false, error: json.error || "Something went wrong, try again" };
    } catch (error) {
      const e = error as Error;
      return { success: false, error: e.message };
    }
  }

  public postCreateDashboard(
    dashboard: IDashboard,
    deviceId: string
  ): Promise<IEither<{ base?: IFieldVersion }, string>> {
    return this.dashboardRequest("/api/dashboards", "POST", { dashboard, deviceId });
  }

  public postUpdateDashboard(
    id: string,
    dashboard: { name: string; text: string },
    base: IFieldVersion | undefined,
    deviceId: string
  ): Promise<IEither<{ base?: IFieldVersion }, string>> {
    return this.dashboardRequest(`/api/dashboard/${encodeURIComponent(id)}`, "POST", { dashboard, base, deviceId });
  }

  public postSelectDashboard(id: string, deviceId: string): Promise<IEither<{ base?: IFieldVersion }, string>> {
    return this.dashboardRequest(`/api/dashboard/${encodeURIComponent(id)}/current`, "POST", { deviceId });
  }

  public deleteDashboard(id: string, deviceId: string): Promise<IEither<{ base?: IFieldVersion }, string>> {
    return this.dashboardRequest(`/api/dashboard/${encodeURIComponent(id)}`, "DELETE", { deviceId });
  }

  public async getStats(): Promise<IStats> {
    const url = UrlUtils_build(`${__API_HOST__}/api/stats`);
    const response = await this.client(url.toString(), { credentials: "include" });
    if (response.status !== 200) {
      throw new Error("Failed to load measurements");
    }
    const json: { stats: IStats } = await response.json();
    return json.stats;
  }

  public async getFullHistory(): Promise<IHistoryRecord[]> {
    const firstPage = await this.getHistory({ limit: 20 });
    if (!Array.isArray(firstPage)) {
      throw new Error("Failed to fetch history");
    }
    return this.getAllHistoryRecords({ alreadyFetchedHistory: firstPage, historyLimit: 20 });
  }

  public async postClaimCoupon(
    code: string,
    platform?: "ios" | "android"
  ): Promise<
    IEither<
      {
        key?: string;
        expires?: number;
        appleOffer?: IAppleOffer;
        googleOffer?: IGoogleOffer;
        affiliate?: string;
      },
      IRedeemCouponError
    >
  > {
    const url = UrlUtils_build(`${__API_HOST__}/api/coupon/claim/${code}`);
    const result = await this.client(url.toString(), {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ platform }),
    });
    const json = await result.json();
    if (result.status === 200) {
      const { key, expires, appleOffer, googleOffer, affiliate } = json.data || {};
      if (key && expires) {
        return { success: true, data: { key, expires } };
      } else if (appleOffer) {
        return { success: true, data: { appleOffer, affiliate } };
      } else if (googleOffer) {
        return { success: true, data: { googleOffer, affiliate } };
      }
    } else if ("error" in json) {
      const error = json.error as IRedeemCouponError;
      if (
        error === "not_authorized" ||
        error === "coupon_not_found" ||
        error === "coupon_already_claimed" ||
        error === "coupon_disabled"
      ) {
        return { success: false, error };
      }
    }
    return { success: false, error: "unknown" };
  }

  public async getStorage(
    tempUserId: string,
    userId?: string,
    storageId?: string,
    adminKey?: string
  ): Promise<IGetStorageResponse> {
    const historylimit = 20;
    const url = UrlUtils_build(`${__API_HOST__}/api/storage`);
    if (tempUserId) {
      url.searchParams.set("tempuserid", tempUserId);
    }
    if (userId != null && adminKey != null) {
      url.searchParams.set("userid", userId);
      url.searchParams.set("key", adminKey);
      if (storageId) {
        url.searchParams.set("storageid", storageId);
      }
    }
    url.searchParams.set("historylimit", historylimit.toString());
    const result = await this.client(url.toString(), { credentials: "include" });
    const json = await result.json();
    if (json.storage?.history) {
      json.storage.history = await this.getAllHistoryRecords({
        alreadyFetchedHistory: json.storage.history,
        historyLimit: historylimit,
        userId: userId != null && adminKey != null ? userId : undefined,
        adminKey: userId != null && adminKey != null ? adminKey : undefined,
      });
    }
    return {
      email: json.email,
      storage: json.storage,
      user_id: json.user_id,
      key: json.key,
      is_new_user: json.is_new_user,
    };
  }

  public async getDebugSnapshotList(userId: string, adminKey: string): Promise<string[]> {
    const url = UrlUtils_build(`${__API_HOST__}/api/debuginfo`);
    url.searchParams.set("userid", userId);
    url.searchParams.set("key", adminKey);
    const result = await this.client(url.toString(), { credentials: "include" });
    const json = await result.json();
    return json.list ?? [];
  }

  public async getDebugSnapshotStorage(
    userId: string,
    adminKey: string,
    timestamp: string
  ): Promise<IStorage | undefined> {
    const url = UrlUtils_build(`${__API_HOST__}/api/debuginfo`);
    url.searchParams.set("userid", userId);
    url.searchParams.set("key", adminKey);
    url.searchParams.set("timestamp", timestamp);
    const result = await this.client(url.toString(), { credentials: "include" });
    const json = await result.json();
    if (json.storage == null) {
      return undefined;
    }
    return JSON.parse(await Encoder_decode(json.storage));
  }

  public async getExceptionData(id: string, key: string): Promise<string | undefined> {
    const apiUrl = UrlUtils_build(`${__API_HOST__}/api/exception/${id}`);
    apiUrl.searchParams.set("key", key);
    try {
      const result = await this.client(apiUrl.toString(), { credentials: "include" });
      const json = await result.json();
      const s3Response = await this.client(json.url);
      return s3Response.text();
    } catch (_) {
      return undefined;
    }
  }

  // A negative verdict is not cached: the phone re-adds the same receipt after a cleanup, and a page-lifetime
  // `false` would delete it again on every sync.
  private async cacheVerdict(key: string, fn: () => Promise<{ result: boolean }>): Promise<boolean> {
    if (cachePromises[key] == null) {
      cachePromises[key] = fn();
    }
    const result = !!(await cachePromises[key]).result;
    if (!result) {
      delete cachePromises[key];
    }
    return result;
  }

  public async postEvent(event: IEventPayload): Promise<void> {
    const nosync =
      typeof window !== "undefined" && UrlUtils_build(window.location.href).searchParams.get("nosync") === "true";
    if (nosync) {
      return;
    }
    const url = UrlUtils_build(`${__API_HOST__}/api/event`);
    await this.client(url.toString(), {
      method: "POST",
      body: JSON.stringify(event),
      credentials: "include",
    });
  }

  public async getUploadedImages(): Promise<string[]> {
    const url = UrlUtils_build(`${__API_HOST__}/api/uploadedimages`);
    const response = await this.client(url.toString(), { credentials: "include" });
    if (response.ok) {
      const json: { data: { images: string[] } } = await response.json();
      return json.data.images;
    } else {
      return [];
    }
  }

  public async postImageUploadUrl(
    fileName: string,
    contentType: string
  ): Promise<{ uploadUrl: string; imageUrl: string; key: string }> {
    const url = UrlUtils_build(`${__API_HOST__}/api/imageuploadurl`);
    const response = await this.client(url.toString(), {
      method: "POST",
      body: JSON.stringify({ fileName, contentType }),
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to get upload URL: ${error}`);
    }

    return response.json();
  }

  public async verifyAppleReceipt(userId: string, appleReceipt: string): Promise<boolean> {
    return this.cacheVerdict(`verifyAppleReceipt:${userId}:${appleReceipt}`, async () => {
      try {
        const url = UrlUtils_build(`${__API_HOST__}/api/verifyapplereceipt`);
        const result = await this.client(url.toString(), {
          method: "POST",
          body: JSON.stringify({ appleReceipt, userId }),
          credentials: "include",
        });
        return result.status === 200 ? result.json() : { result: true };
      } catch {
        return { result: true };
      }
    });
  }

  public async verifyGooglePurchaseToken(userId: string, googlePurchaseToken: string): Promise<boolean> {
    return this.cacheVerdict(`verifyGooglePurchaseToken:${userId}:${googlePurchaseToken}`, async () => {
      try {
        const url = UrlUtils_build(`${__API_HOST__}/api/verifygooglepurchasetoken`);
        const result = await this.client(url.toString(), {
          method: "POST",
          body: JSON.stringify({ googlePurchaseToken, userId }),
          credentials: "include",
        });
        return result.status === 200 ? result.json() : { result: true };
      } catch {
        return { result: true };
      }
    });
  }

  public async verifySubscriptionKey(userId: string, key: string): Promise<{ clear: boolean }> {
    try {
      const url = UrlUtils_build(`${__API_HOST__}/api/verifysubscriptionkey`);
      // The server only verifies keys outside of prod when `enforce` is set — tests rely on it
      const enforce =
        typeof window !== "undefined" && window.location?.href
          ? !!UrlUtils_build(window.location.href).searchParams.get("enforce")
          : false;
      const result = await this.client(url.toString(), {
        method: "POST",
        body: JSON.stringify({ user: userId, key, enforce }),
        credentials: "include",
      });
      if (result.status !== 200) {
        return { clear: false };
      }
      const json = (await result.json()) as { data?: { clear?: boolean } };
      return { clear: !!json.data?.clear };
    } catch {
      return { clear: false };
    }
  }

  public async postBackupAccount(): Promise<string> {
    const url = UrlUtils_build(`${__API_HOST__}/api/backupaccount`);
    const response = await this.client(url.toString(), { method: "POST", credentials: "include" });
    if (!response.ok) {
      throw new Error(`Account backup failed with status ${response.status}`);
    }
    const json: { storageId: string } = await response.json();
    return json.storageId;
  }

  public async deleteAccount(): Promise<boolean> {
    const url = UrlUtils_build(`${__API_HOST__}/api/deleteaccount`);
    const response = await this.changeAuth(url.toString(), { method: "DELETE", credentials: "include" });
    const json = await response.json();
    return json.data === "ok";
  }

  public async postShortUrl(urlToShorten: string, type: string, src?: string): Promise<string> {
    const url = UrlUtils_build(`${__API_HOST__}/shorturl/${type}`);
    const result = await this.client(url.toString(), {
      method: "POST",
      credentials: "include",
      body: JSON.stringify({ url: urlToShorten, src }),
    });
    if (result.ok) {
      const json: { url: string } = await result.json();
      return UrlUtils_build(json.url, __HOST__).toString();
    } else {
      throw new Error("Couldn't shorten url");
    }
  }

  public async getDataFromShortUrl(type: "p" | "n", id: string): Promise<{ data: string; s?: string; u?: string }> {
    const url = UrlUtils_build(`${__API_HOST__}/api/${type}/${id}`);
    const result = await this.client(url.toString(), { credentials: "include" });
    if (result.ok) {
      const json: { data: string; s?: string; u?: string } = await result.json();
      return json;
    } else {
      throw new Error(`Couldn't parse short url: ${url.toString()}`);
    }
  }

  public async programsIndex(): Promise<IProgramIndexEntry[]> {
    const response = await this.client(`${__HOST__}/programdata/index.json?v=${__COMMIT_HASH__}`);
    return response.json();
  }

  public async programDetail(id: string, category: string = "builtin"): Promise<IProgramDetail> {
    const response = await this.client(`${__HOST__}/programdata/programs/${category}/${id}.json?v=${__COMMIT_HASH__}`);
    return response.json();
  }

  public async getMuscles(exercise: string): Promise<IMuscleGeneratorResponse | undefined> {
    const url = UrlUtils_build(`${__API_HOST__}/api/muscles`);
    url.searchParams.set("exercise", exercise);
    if (typeof window !== "undefined" && window.tempUserId) {
      url.searchParams.set("tempuserid", window.tempUserId);
    }
    const response = await this.client(url.toString(), { credentials: "include" });
    if (response.ok) {
      const json: { data: IMuscleGeneratorResponse } = await response.json();
      return json.data;
    } else {
      return undefined;
    }
  }

  public async getUserContext(): Promise<{ account?: IAccount; units?: IUnit }> {
    const result = await this.client(`${__API_HOST__}/api/usercontext`, {
      method: "GET",
      credentials: "include",
    });
    if (result.ok) {
      const json = await result.json();
      return { account: json.account || undefined, units: json.units || undefined };
    }
    return {};
  }

  private async socialRequest<T>(method: string, path: string, body?: unknown): Promise<IEither<T, string>> {
    try {
      const result = await this.client(`${__API_HOST__}${path}`, {
        method,
        credentials: "include",
        ...(body != null ? { body: JSON.stringify(body), headers: { "Content-Type": "application/json" } } : {}),
      });
      const json = await result.json().catch(() => ({}));
      if (result.ok) {
        return { success: true, data: json.data as T };
      }
      return { success: false, error: typeof json.error === "string" ? json.error : `http${result.status}` };
    } catch (e) {
      return { success: false, error: "network" };
    }
  }

  public createFollowInvite(): Promise<IEither<{ token: string; url: string; expiresAt: number }, string>> {
    return this.socialRequest("POST", "/api/follow/invites", {});
  }

  public getFollowInvite(token: string): Promise<IEither<{ nickname?: string; isSelf: boolean }, string>> {
    return this.socialRequest("GET", `/api/follow/invites/${encodeURIComponent(token)}`);
  }

  public requestFollow(token: string): Promise<IEither<IFollowRequest & { status: "pending" | "approved" }, string>> {
    return this.socialRequest("POST", `/api/follow/invites/${encodeURIComponent(token)}/request`, {});
  }

  public getFollows(): Promise<IEither<IFollowsResponse, string>> {
    return this.socialRequest("GET", "/api/follows");
  }

  public approveFollow(
    requestId: string,
    permissions: IFollowPermissions,
    followBack: boolean
  ): Promise<IEither<IFollowsResponse, string>> {
    return this.socialRequest("POST", `/api/follows/requests/${encodeURIComponent(requestId)}/approve`, {
      permissions,
      followBack,
    });
  }

  public removeFollowRequest(requestId: string): Promise<IEither<IFollowsResponse, string>> {
    return this.socialRequest("DELETE", `/api/follows/requests/${encodeURIComponent(requestId)}`);
  }

  public setFollowerPermissions(
    userId: string,
    permissions: IFollowPermissions
  ): Promise<IEither<IFollowsResponse, string>> {
    return this.socialRequest("PUT", `/api/follows/followers/${encodeURIComponent(userId)}/permissions`, {
      permissions,
    });
  }

  public unfollow(userId: string): Promise<IEither<IFollowsResponse, string>> {
    return this.socialRequest("DELETE", `/api/follows/following/${encodeURIComponent(userId)}`);
  }

  public removeFollower(userId: string): Promise<IEither<IFollowsResponse, string>> {
    return this.socialRequest("DELETE", `/api/follows/followers/${encodeURIComponent(userId)}`);
  }

  public getFeed(args: { cursor?: string; owners?: string[] }): Promise<IEither<IFeedResponse, string>> {
    const url = UrlUtils_build(`${__API_HOST__}/api/feed`);
    if (args.cursor) {
      url.searchParams.set("cursor", args.cursor);
    }
    if (args.owners) {
      url.searchParams.set("owners", args.owners.join(","));
    }
    return this.socialRequest("GET", `${url.pathname}${url.search}`);
  }

  public getFriendPrograms(ownerId: string): Promise<IEither<{ programs: IFriendProgramSummary[] }, string>> {
    return this.socialRequest("GET", `/api/friends/${encodeURIComponent(ownerId)}/programs`);
  }

  public getFriendProgram(ownerId: string, programId: string): Promise<IEither<IFriendProgramContext, string>> {
    return this.socialRequest(
      "GET",
      `/api/friends/${encodeURIComponent(ownerId)}/programs/${encodeURIComponent(programId)}`
    );
  }

  public saveFriendProgram(
    ownerId: string,
    programId: string,
    text: string,
    base: string
  ): Promise<IEither<{ id: string; base: string }, string>> {
    return this.socialRequest(
      "POST",
      `/api/friends/${encodeURIComponent(ownerId)}/programs/${encodeURIComponent(programId)}`,
      { text, base }
    );
  }

  public getProgramEdits(): Promise<IEither<IProgramEditsResponse, string>> {
    return this.socialRequest("GET", "/api/program-edits");
  }

  public getProgramEditsFor(programId: string): Promise<IEither<IProgramEditsForProgram, string>> {
    return this.socialRequest("GET", `/api/program-edits/${encodeURIComponent(programId)}`);
  }

  public markProgramEditsSeen(programId: string): Promise<IEither<IProgramEditsResponse, string>> {
    return this.socialRequest("POST", "/api/program-edits/seen", { programId });
  }

  public getOwnReactions(recordIds: number[]): Promise<IEither<Partial<Record<string, IReactionSummary>>, string>> {
    return this.socialRequest("GET", `/api/reactions?ids=${recordIds.join(",")}`);
  }

  public setReaction(
    ownerId: string,
    recordId: number,
    reaction: IReaction | undefined
  ): Promise<IEither<unknown, string>> {
    const path = `/api/reactions/${encodeURIComponent(ownerId)}/${recordId}`;
    return reaction != null ? this.socialRequest("PUT", path, { reaction }) : this.socialRequest("DELETE", path);
  }

  public async getApiKeys(): Promise<{ key: string; name: string; createdAt: number }[]> {
    const result = await this.client(`${__API_HOST__}/api/apikeys`, {
      method: "GET",
      credentials: "include",
    });
    if (result.ok) {
      const json = await result.json();
      return json.data?.keys || [];
    }
    return [];
  }

  public async postPushToken(args: { deviceId: string; platform: "ios" | "android"; token: string }): Promise<void> {
    const result = await this.client(`${__API_HOST__}/api/pushtoken`, {
      method: "POST",
      body: JSON.stringify(args),
      credentials: "include",
      headers: { "Content-Type": "application/json" },
    });
    if (!result.ok) {
      throw new Error(`postPushToken failed: ${result.status}`);
    }
  }

  public async deletePushToken(deviceId: string): Promise<void> {
    const result = await this.client(`${__API_HOST__}/api/pushtoken/${encodeURIComponent(deviceId)}`, {
      method: "DELETE",
      credentials: "include",
    });
    if (!result.ok) {
      throw new Error(`deletePushToken failed: ${result.status}`);
    }
  }

  public async createApiKey(name: string): Promise<{ key: string; name: string; createdAt: number } | undefined> {
    const result = await this.client(`${__API_HOST__}/api/apikeys`, {
      method: "POST",
      body: JSON.stringify({ name }),
      credentials: "include",
      headers: { "Content-Type": "application/json" },
    });
    if (result.ok) {
      const json = await result.json();
      return json.data;
    }
    return undefined;
  }

  public async deleteApiKey(key: string): Promise<boolean> {
    const result = await this.client(`${__API_HOST__}/api/apikeys/${encodeURIComponent(key)}`, {
      method: "DELETE",
      credentials: "include",
    });
    return result.ok;
  }
}
