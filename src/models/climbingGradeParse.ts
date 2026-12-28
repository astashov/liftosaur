import type { IClimbingGradeData } from "../types";
import type { ClimbingGrade } from "./climbingGrade";
import { HuecoGrade_parse } from "./climbingGradeHueco";
import { YdsGrade_parse } from "./climbingGradeYds";

export function ClimbingGrade_parse(text: string): ClimbingGrade | undefined {
  return HuecoGrade_parse(text) ?? YdsGrade_parse(text);
}

export function ClimbingGrade_isData(value: unknown): value is IClimbingGradeData {
  return typeof value === "object" && value != null && "scale" in value && "text" in value;
}

export function ClimbingGrade_fromData(data: IClimbingGradeData): ClimbingGrade | undefined {
  const grade = ClimbingGrade_parse(data.text);
  return grade?.scale === data.scale ? grade : undefined;
}
