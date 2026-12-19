interface IRecapFrameSize {
  width: number;
  height: number;
}

const HOME_INDICATOR_INSET = 34;

// Android's window size can leave out the system bars, and the web safe area frame is the document's height.
export function RecapFrame_size(isWeb: boolean, window: IRecapFrameSize, safeArea: IRecapFrameSize): IRecapFrameSize {
  const { width, height } = isWeb ? window : safeArea;
  return { width, height };
}

export function RecapFrame_bottomLift(bottomInset: number): number {
  return Math.max(0, bottomInset - HOME_INDICATOR_INSET);
}
