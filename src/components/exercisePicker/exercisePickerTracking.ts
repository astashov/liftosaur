import { IExercisePickerState } from "../../types";

export type IExercisePickerAction = "add" | "swap";

type ITrackedPickerState = Pick<IExercisePickerState, "mode" | "exerciseType">;

export function ExercisePickerTracking_action(
  state: Pick<IExercisePickerState, "exerciseType">
): IExercisePickerAction {
  return state.exerciseType ? "swap" : "add";
}

export function ExercisePickerTracking_contextExtra(state: ITrackedPickerState): Record<string, string | number> {
  return { mode: state.mode, action: ExercisePickerTracking_action(state) };
}

export function ExercisePickerTracking_valueExtra(
  state: ITrackedPickerState,
  value: string | number
): Record<string, string | number> {
  return { ...ExercisePickerTracking_contextExtra(state), value };
}

export function ExercisePickerTracking_toggleExtra(
  state: ITrackedPickerState,
  value: string,
  wasSelected: boolean
): Record<string, string | number> {
  return { ...ExercisePickerTracking_valueExtra(state, value), selected: wasSelected ? 0 : 1 };
}
