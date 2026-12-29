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

  public static fromString<T extends ClimbingGrade>(this: new (text: string) => T, text: string): T | undefined {
    const grade = new this(text);
    return grade.ordinal() >= 0 ? grade : undefined;
  }

  public ordinal(): number {
    return this.grades.indexOf(this.text);
  }

  public toData(): IClimbingGradeData {
    return { scale: this.scale, text: this.text };
  }
}
