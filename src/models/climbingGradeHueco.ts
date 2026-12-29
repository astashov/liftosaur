import { ClimbingGrade } from "./climbingGrade";

const HUECO_GRADES = ["VB", ...Array.from({ length: 17 }, (_, i) => `V${i}`)];

export class HuecoGrade extends ClimbingGrade {
  public readonly scale = "hueco";
  protected readonly grades = HUECO_GRADES;
}
