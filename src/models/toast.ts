import { ILensRecordingPayload, lb } from "lens-shmens";
import type { IState } from "./state";
import { UidFactory_generateUid } from "../utils/generator";

const DISMISS_DISTANCE = 40;
const DISMISS_VELOCITY = 500;

export function Toast_show(message: string): ILensRecordingPayload<IState> {
  return lb<IState>()
    .p("toast")
    .record({ id: UidFactory_generateUid(8), message });
}

export function Toast_clearIfCurrent(id: string): ILensRecordingPayload<IState> {
  return lb<IState>()
    .p("toast")
    .recordModify((toast) => (toast?.id === id ? undefined : toast));
}

export function Toast_shouldDismiss(translationY: number, velocityY: number): boolean {
  "worklet";
  return translationY > DISMISS_DISTANCE || velocityY > DISMISS_VELOCITY;
}
