import type { IProgramState, IUnit } from "../types";
import { ClimbingGrade_isData } from "./climbingGradeParse";
import { Weight_display, Weight_convertTo, Weight_eq, Weight_print, Weight_type } from "./weight";

export type IProgramStateValue = IProgramState[string];

export function ProgramStateValue_eq(a: IProgramStateValue, b: IProgramStateValue): boolean {
  if (ClimbingGrade_isData(a) || ClimbingGrade_isData(b)) {
    return ClimbingGrade_isData(a) && ClimbingGrade_isData(b) && a.scale === b.scale && a.text === b.text;
  }
  return Weight_eq(a, b);
}

export function ProgramStateValue_type(value: IProgramStateValue): string {
  return ClimbingGrade_isData(value) ? "climbingGrade" : Weight_type(value);
}

export function ProgramStateValue_print(value: IProgramStateValue): string {
  return ClimbingGrade_isData(value) ? value.text : Weight_print(value);
}

export function ProgramStateValue_display(value: IProgramStateValue, units: IUnit): string {
  return ClimbingGrade_isData(value) ? value.text : Weight_display(Weight_convertTo(value as number, units));
}
