import { IRecapMotion } from "./recapMotion";

export type IRecapVideoMode = "none" | "hidden" | "paused" | "playing";

export interface IRecapPlaybackState {
  activeIndex: number;
  appActive: boolean;
  sharing: boolean;
  sharingIndex?: number;
  sharedIndex?: number;
  musicOn: boolean;
}

export type IRecapPlaybackEvent =
  | { type: "page"; index: number }
  | { type: "app"; active: boolean }
  | { type: "share"; sharing: boolean }
  | { type: "toggleMusic" };

export function RecapPlayback_initial(): IRecapPlaybackState {
  return { activeIndex: 0, appActive: true, sharing: false, musicOn: false };
}
export function RecapPlayback_next(state: IRecapPlaybackState, event: IRecapPlaybackEvent): IRecapPlaybackState {
  switch (event.type) {
    case "page":
      return {
        ...state,
        activeIndex: event.index,
        sharedIndex: event.index === state.activeIndex ? state.sharedIndex : undefined,
      };
    case "app":
      return { ...state, appActive: event.active };
    case "share": {
      const target = event.sharing ? state.activeIndex : (state.sharingIndex ?? state.activeIndex);
      return {
        ...state,
        sharing: event.sharing,
        sharingIndex: event.sharing ? target : undefined,
        sharedIndex: target,
      };
    }
    case "toggleMusic":
      return { ...state, musicOn: !state.musicOn };
  }
}

function isVisible(state: IRecapPlaybackState): boolean {
  return state.appActive && !state.sharing;
}

export function RecapPlayback_musicPlaying(state: IRecapPlaybackState): boolean {
  return isVisible(state) && state.musicOn;
}

export function RecapPlayback_videoPlaying(state: IRecapPlaybackState, index: number): boolean {
  return isVisible(state) && index === state.activeIndex;
}

export function RecapPlayback_motion(state: IRecapPlaybackState, index: number): IRecapMotion {
  if (state.sharing) {
    return "final";
  }
  if (index !== state.activeIndex) {
    return "rest";
  }
  return state.sharedIndex === index ? "final" : "play";
}

export function RecapPlayback_isSharing(state: IRecapPlaybackState, index: number): boolean {
  return state.sharing && state.sharingIndex === index;
}

export function RecapPlayback_videoRewinds(mode: IRecapVideoMode): boolean {
  return mode === "paused";
}

export function RecapPlayback_videoPages(state: IRecapPlaybackState, pageCount: number): number[] {
  return [state.activeIndex, state.activeIndex + 1].filter((i) => i >= 0 && i < pageCount);
}

export function RecapPlayback_video(state: IRecapPlaybackState, index: number, pageCount: number): IRecapVideoMode {
  if (!RecapPlayback_videoPages(state, pageCount).includes(index)) {
    return "none";
  }
  if (state.sharing) {
    return "hidden";
  }
  return RecapPlayback_videoPlaying(state, index) ? "playing" : "paused";
}
