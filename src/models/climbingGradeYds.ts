import { ClimbingGrade } from "./climbingGrade";

const YDS_GRADES = [
  ...Array.from({ length: 10 }, (_, i) => `YDS5.${i}`),
  ...[10, 11, 12, 13, 14, 15].flatMap((major) =>
    ["a", "b", "c", "d"].flatMap((letter) => ["-", "", "+"].map((modifier) => `YDS5.${major}${letter}${modifier}`))
  ),
];

export class YdsGrade extends ClimbingGrade {
  public readonly scale = "yds";
  protected readonly grades = YDS_GRADES;
}

export function YdsGrade_parse(text: string): YdsGrade | undefined {
  return YDS_GRADES.includes(text) ? new YdsGrade(text) : undefined;
}
