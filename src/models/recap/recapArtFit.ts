export interface IRecapArtBox {
  width: number;
  height: number;
  content: [number, number, number, number];
}

export interface IRecapArtRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

const MARGIN = 0.04;

const FRAME_600: Pick<IRecapArtBox, "width" | "height"> = { width: 600, height: 900 };

const CONTENT: Record<string, IRecapArtBox> = {
  balanced: { ...FRAME_600, content: [100, 255, 391, 481] },
  "bench-bottom": { ...FRAME_600, content: [51, 187, 470, 463] },
  "bench-top": { ...FRAME_600, content: [51, 187, 470, 463] },
  book: { ...FRAME_600, content: [100, 255, 355, 481] },
  cake: { ...FRAME_600, content: [20, 260, 566, 502] },
  "club-near": { ...FRAME_600, content: [60, 0, 497, 803] },
  club: { ...FRAME_600, content: [60, 155, 431, 634] },
  "deadlift-bottom": { ...FRAME_600, content: [10, 255, 584, 500] },
  "deadlift-top": { ...FRAME_600, content: [10, 255, 584, 500] },
  door: { ...FRAME_600, content: [31, 142, 539, 695] },
  doorframe: { ...FRAME_600, content: [58, 102, 482, 702] },
  early: { ...FRAME_600, content: [100, 255, 333, 480] },
  evening: { ...FRAME_600, content: [99, 255, 363, 481] },
  flex: { ...FRAME_600, content: [100, 255, 391, 481] },
  hourglass: { ...FRAME_600, content: [22, 185, 527, 570] },
  hug: { ...FRAME_600, content: [54, 255, 482, 482] },
  legs: { ...FRAME_600, content: [70, 163, 410, 595] },
  lunch: { ...FRAME_600, content: [100, 255, 355, 481] },
  night: { ...FRAME_600, content: [95, 198, 399, 538] },
  phone: { ...FRAME_600, content: [62, 187, 475, 598] },
  piles: { ...FRAME_600, content: [9, 136, 581, 636] },
  podium: { ...FRAME_600, content: [41, 254, 518, 635] },
  point: { width: 968, height: 1070, content: [134, 134, 700, 802] },
  "press-rack": { ...FRAME_600, content: [26, 219, 551, 517] },
  "press-top": { ...FRAME_600, content: [26, 219, 551, 517] },
  pull: { ...FRAME_600, content: [97, 255, 404, 481] },
  push: { ...FRAME_600, content: [99, 255, 365, 481] },
  selfie: { ...FRAME_600, content: [100, 255, 398, 481] },
  "squat-bottom": { ...FRAME_600, content: [9, 255, 586, 500] },
  "squat-top": { ...FRAME_600, content: [9, 255, 586, 500] },
  tent: { width: 593, height: 900, content: [22, 394, 562, 404] },
  walk: { ...FRAME_600, content: [52, 145, 467, 649] },
  weekday: { width: 713, height: 943, content: [68, 68, 577, 807] },
  wheelbarrow: { ...FRAME_600, content: [7, 199, 585, 538] },
};

export function RecapArtFit_box(name: string): IRecapArtBox {
  return CONTENT[name] ?? { ...FRAME_600, content: [0, 0, 600, 900] };
}

export function RecapArtFit_contentBottom(container: { width: number; height: number }, box: IRecapArtBox): number {
  const [, y, , h] = box.content;
  const rect = RecapArtFit_rect(container, box);
  return rect.top + ((y + h) / box.height) * rect.height;
}

export function RecapArtFit_rect(container: { width: number; height: number }, box: IRecapArtBox): IRecapArtRect {
  const [x, y, w, h] = box.content;
  const paddedWidth = w * (1 + 2 * MARGIN);
  const paddedHeight = h * (1 + 2 * MARGIN);
  const scale = Math.min(container.width / paddedWidth, container.height / paddedHeight);
  return {
    left: container.width / 2 - (x + w / 2) * scale,
    top: container.height / 2 - (y + h / 2) * scale,
    width: box.width * scale,
    height: box.height * scale,
  };
}
