const MARGIN_ABOVE_TITLE = 32;
const TITLE_OFFSET = 56;
const BOTTOM_CUT = 12;
const MARK_BOTTOM = 20;
const MARK_SPACE = 72;

export interface IRecapShareCrop {
  top: number;
  height: number;
  markBottom: number;
}

export function RecapShareCrop_contentBottom(
  fillTop: number | undefined,
  fillContentBottom: number | undefined,
  lastElementBottom: number | undefined
): number | undefined {
  return fillTop != null && fillContentBottom != null ? fillTop + fillContentBottom : lastElementBottom;
}

export function RecapShareCrop_rect(
  pageHeight: number,
  topInset: number,
  sharing: boolean,
  contentBottom?: number
): IRecapShareCrop {
  if (!sharing) {
    return { top: 0, height: pageHeight, markBottom: MARK_BOTTOM };
  }
  const top = topInset + TITLE_OFFSET - MARGIN_ABOVE_TITLE;
  const pageBottom = pageHeight - BOTTOM_CUT;
  const bottom = contentBottom != null ? Math.min(pageBottom, contentBottom + MARK_SPACE) : pageBottom;
  return { top, height: bottom - top, markBottom: MARK_BOTTOM };
}
