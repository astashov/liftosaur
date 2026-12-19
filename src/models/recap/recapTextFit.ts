const BOLD_CHAR_WIDTH_EM = 0.62;
const REGULAR_CHAR_WIDTH_EM = 0.55;

export function RecapTextFit_font(
  texts: string[],
  width: number,
  maxFont: number,
  weight: "bold" | "regular" = "bold",
  minFont: number = 0
): number {
  const chars = Math.max(1, ...texts.map((t) => t.length));
  const em = weight === "bold" ? BOLD_CHAR_WIDTH_EM : REGULAR_CHAR_WIDTH_EM;
  return Math.min(maxFont, Math.max(minFont, width / (chars * em)));
}

const NBSP = "\u00A0";
const MAX_GLUED_ENDING_CHARS = 12;

export function RecapTextFit_wrap(text: string): string {
  const glued = text
    .replace(/(\d) (AM|PM|lb|kg)\b/g, `$1${NBSP}$2`)
    .replace(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d)/g, `$1${NBSP}$2`);
  return glued.replace(/(\S+) (\S+)$/, (ending, before, last) =>
    ending.length <= MAX_GLUED_ENDING_CHARS ? `${before}${NBSP}${last}` : ending
  );
}

const CARD_ASPECT = 63 / 88;
const CARD_MAX_SCREEN_SHARE = 0.84;

export function RecapTextFit_tradingCardWidth(screenWidth: number, areaHeight: number, captionHeight: number): number {
  return Math.min(screenWidth * CARD_MAX_SCREEN_SHARE, Math.max(0, areaHeight - captionHeight) * CARD_ASPECT);
}
