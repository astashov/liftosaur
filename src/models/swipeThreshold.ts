export interface ISwipeThresholdResult {
  latched: boolean;
  shouldFeedback: boolean;
}

const RELEASE_HYSTERESIS = 8;

export function SwipeThreshold_crossed(
  wasOpen: boolean,
  latched: boolean,
  translateX: number,
  openThreshold: number
): ISwipeThresholdResult {
  "worklet";
  if (wasOpen) {
    return { latched, shouldFeedback: false };
  }
  const distance = -translateX;
  if (!latched && distance > openThreshold) {
    return { latched: true, shouldFeedback: true };
  }
  if (latched && distance < openThreshold - RELEASE_HYSTERESIS) {
    return { latched: false, shouldFeedback: false };
  }
  return { latched, shouldFeedback: false };
}
