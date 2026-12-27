export type IAnalyticsPhase = "undecided" | "initializing" | "running" | "stopped";

export interface IAnalyticsLifecycle<TPurchase> {
  phase: IAnalyticsPhase;
  heldPurchases: TPurchase[];
}

const MAX_HELD_PURCHASES = 20;

export function AnalyticsLifecycle_initial<TPurchase>(): IAnalyticsLifecycle<TPurchase> {
  return { phase: "undecided", heldPurchases: [] };
}

export function AnalyticsLifecycle_initialize<TPurchase>(lifecycle: IAnalyticsLifecycle<TPurchase>): {
  lifecycle: IAnalyticsLifecycle<TPurchase>;
  start: boolean;
} {
  if (lifecycle.phase !== "undecided") {
    return { lifecycle, start: false };
  }
  return { lifecycle: { ...lifecycle, phase: "initializing" }, start: true };
}

export function AnalyticsLifecycle_started<TPurchase>(lifecycle: IAnalyticsLifecycle<TPurchase>): {
  lifecycle: IAnalyticsLifecycle<TPurchase>;
  startSdk: boolean;
  flush: TPurchase[];
} {
  if (lifecycle.phase !== "initializing") {
    return { lifecycle, startSdk: false, flush: [] };
  }
  return { lifecycle: { phase: "running", heldPurchases: [] }, startSdk: true, flush: lifecycle.heldPurchases };
}

export function AnalyticsLifecycle_disable<TPurchase>(lifecycle: IAnalyticsLifecycle<TPurchase>): {
  lifecycle: IAnalyticsLifecycle<TPurchase>;
  stopSdk: boolean;
} {
  const stopSdk = lifecycle.phase === "initializing" || lifecycle.phase === "running";
  return { lifecycle: { phase: "stopped", heldPurchases: [] }, stopSdk };
}

export function AnalyticsLifecycle_purchase<TPurchase>(
  lifecycle: IAnalyticsLifecycle<TPurchase>,
  purchase: TPurchase
): { lifecycle: IAnalyticsLifecycle<TPurchase>; send: boolean } {
  switch (lifecycle.phase) {
    case "running":
      return { lifecycle, send: true };
    case "stopped":
      return { lifecycle, send: false };
    case "undecided":
    case "initializing":
      return {
        lifecycle: {
          ...lifecycle,
          heldPurchases: [...lifecycle.heldPurchases, purchase].slice(-MAX_HELD_PURCHASES),
        },
        send: false,
      };
  }
}

export function AnalyticsLifecycle_canTrack<TPurchase>(lifecycle: IAnalyticsLifecycle<TPurchase>): boolean {
  return lifecycle.phase === "running";
}

export function AnalyticsLifecycle_canSetIdentity<TPurchase>(lifecycle: IAnalyticsLifecycle<TPurchase>): boolean {
  return lifecycle.phase === "initializing" || lifecycle.phase === "running";
}
