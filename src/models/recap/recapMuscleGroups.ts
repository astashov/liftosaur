import { IAllCustomExercises, IBodyPart, IExerciseType } from "../../types";
import { Exercise_getMetadata } from "../exercise";
import { IRecapGroup } from "./recapTypes";

const GROUP_OF_BODY_PART: Partial<Record<IBodyPart, IRecapGroup>> = {
  "Upper Arms": "arms",
  Forearms: "arms",
  Thighs: "legs",
  Hips: "legs",
  Calves: "legs",
  Chest: "push",
  Shoulders: "push",
  Back: "pull",
  Waist: "core",
};

export function RecapMuscleGroups_of(
  exercise: IExerciseType,
  customExercises: IAllCustomExercises
): IRecapGroup[] | undefined {
  const parts = customExercises[exercise.id]?.meta.bodyParts ?? Exercise_getMetadata(exercise.id).bodyParts;
  if (parts == null || parts.length === 0) {
    return undefined;
  }
  return parts.map((p) => GROUP_OF_BODY_PART[p]).filter((g): g is IRecapGroup => g != null);
}
