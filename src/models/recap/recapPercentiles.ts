import { IRecapRank } from "./recapTypes";

function distinctWithCountBelow(values: number[]): Array<{ value: number; below: number }> {
  const sorted = [...values].sort((a, b) => a - b);
  const result: Array<{ value: number; below: number }> = [];
  sorted.forEach((value, i) => {
    if (i === 0 || value !== sorted[i - 1]) {
      result.push({ value, below: i });
    }
  });
  return result;
}

export function RecapPercentiles_topCutoff(values: number[], share: number): number {
  const n = values.length;
  const groups = distinctWithCountBelow(values);
  for (let g = 0; g < groups.length; g++) {
    const atOrBelow = g + 1 < groups.length ? groups[g + 1].below : n;
    if (groups[g].value > 0 && n - atOrBelow < share * n) {
      return groups[g].value;
    }
  }
  return Infinity;
}

export function RecapPercentiles_ranks(values: number[], percents: number[]): IRecapRank[] {
  const n = values.length;
  const groups = distinctWithCountBelow(values);
  const ranks: IRecapRank[] = [];
  for (const percent of percents) {
    const group = groups.find((g) => g.below >= (percent / 100) * n);
    if (group != null) {
      ranks.push({ value: group.value, belowPercent: percent });
    }
  }
  return ranks;
}
