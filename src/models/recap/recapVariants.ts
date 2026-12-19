import { IRecapCard, IRecapLifterType, IRecapRarity } from "./recapTypes";

const LIFTER_TYPES: IRecapLifterType[] = ["armDayDino", "legDayLegend", "pushPro", "pullMachine", "balancedBeast"];
const RARITIES: IRecapRarity[] = ["standard", "rare", "legendary"];
const TIME_OF_DAY_FROM_HOURS = [6, 11, 17, 21];
const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];
const CLUB_CROSSED_RATIO = 1.02;
const CLUB_CLOSE_RATIO = 0.97;

const SAMPLE_PROGRAMS = [
  { name: "GZCLP", weeks: 12 },
  { name: "5/3/1 Boring But Big with Joker Sets", weeks: 9 },
  { name: "Reddit PPL", weeks: 6 },
  { name: "Texas Method", weeks: 5 },
  { name: "Starting Strength", weeks: 4 },
];

function fill<T>(items: T[], samples: T[], count: number): T[] {
  const pool = [...items, ...samples];
  return Array.from({ length: count }, (_, i) => pool[i % pool.length]);
}

function variantsOf(card: IRecapCard): IRecapCard[] {
  switch (card.id) {
    case "timeOfDay":
      return TIME_OF_DAY_FROM_HOURS.map((fromHour) => ({ ...card, fromHour, variant: `from ${fromHour}:00` }));
    case "weekday":
      return WEEKDAYS.map((weekday) => ({ ...card, weekday, variant: `day ${weekday}` }));
    case "club":
      return [false, true].map((isClose) => ({
        ...card,
        isClose,
        totalLb: card.clubLb * (isClose ? CLUB_CLOSE_RATIO : CLUB_CROSSED_RATIO),
        variant: isClose ? "almost" : "crossed",
      }));
    case "lifterType":
      return LIFTER_TYPES.map((type) => ({ ...card, type, variant: type }));
    case "programs":
      return [1, 3, 5].map((count) => ({
        ...card,
        programs: fill(card.programs, SAMPLE_PROGRAMS, count),
        variant: `${count} programs`,
      }));
    case "prs":
      return card.best.length > 0
        ? [1, 3].map((count) => ({ ...card, best: fill(card.best, card.best, count), variant: `${count} PRs` }))
        : [card];
    case "tradingCard":
      return LIFTER_TYPES.flatMap((lifterType) =>
        RARITIES.map((rarity) => ({ ...card, lifterType, rarity, variant: `${lifterType} · ${rarity}` }))
      );
    default:
      return [card];
  }
}

export function RecapVariants_expand(cards: IRecapCard[]): IRecapCard[] {
  return cards.flatMap(variantsOf);
}
