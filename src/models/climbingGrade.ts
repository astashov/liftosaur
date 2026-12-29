import type { IClimbingGradeData, IClimbingScale } from "../types";
import type { IOrdinal } from "./ordinal";

export interface IClimbingGradeScale<T extends ClimbingGrade> {
  new (text: string): T;
  fromString(text: string): T | undefined;
}

export abstract class ClimbingGrade implements IOrdinal {
  public abstract readonly scale: IClimbingScale;
  protected abstract readonly grades: readonly string[];

  constructor(public readonly text: string) {}

  public ordinal(): number {
    return this.grades.indexOf(this.text);
  }

  public toData(): IClimbingGradeData {
    return { scale: this.scale, text: this.text };
  }
}
