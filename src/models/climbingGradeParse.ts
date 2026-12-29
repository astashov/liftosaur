import type { IClimbingGradeData } from "../types";
import type { ClimbingGrade, IClimbingGradeScale } from "./climbingGrade";
import { HuecoGrade } from "./climbingGradeHueco";
import { YdsGrade } from "./climbingGradeYds";

const SCALES: IClimbingGradeScale<ClimbingGrade>[] = [HuecoGrade, YdsGrade];

export function ClimbingGrade_parse(text: string): ClimbingGrade | undefined {
  for (const scale of SCALES) {
    const grade = scale.fromString(text);
    if (grade != null) {
      return grade;
    }
  }
  return undefined;
}

export function ClimbingGrade_isData(value: unknown): value is IClimbingGradeData {
  return typeof value === "object" && value != null && "scale" in value && "text" in value;
}

export function ClimbingGrade_fromData(data: IClimbingGradeData): ClimbingGrade | undefined {
  const grade = ClimbingGrade_parse(data.text);
  return grade?.scale === data.scale ? grade : undefined;
}
