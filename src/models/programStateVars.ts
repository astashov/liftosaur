import type { IPlannerProgram, ISettings } from "../types";
import type { IStateVarsModalData } from "../navigation/ModalStateContext";
import type { ILiftoEditorStateVarEntry } from "../components/primitives/liftoEditorActions";
import {
  LiftoEditorStateVars_context,
  LiftoEditorStateVars_fromEntries,
  LiftoEditorStateVars_print,
} from "../components/primitives/liftoEditorStateVars";
import type { IPlannerProgramExercise } from "../pages/planner/models/types";
import { PlannerProgramExercise_getState } from "../pages/planner/models/plannerProgramExercise";
import { PlannerStateVars_fromArgs } from "../pages/planner/models/plannerStateVars";
import { PP_iterate2 } from "./pp";
import { IProgramRewriteResult, ProgramRewrite_instances } from "./programRewrite";
import { ProgramStateValue_print } from "./programStateValue";
import { ObjectUtils_clone, ObjectUtils_entries, ObjectUtils_isNotEmpty } from "../utils/object";

export interface IProgramStateVarsTarget {
  programId: string;
  exerciseKey: string;
  entries: ILiftoEditorStateVarEntry[];
}

export function ProgramStateVars_isEditable(exercise: IPlannerProgramExercise | undefined): boolean {
  return exercise?.progress?.type === "custom" && ObjectUtils_isNotEmpty(PlannerProgramExercise_getState(exercise));
}

export function ProgramStateVars_entries(exercise: IPlannerProgramExercise): ILiftoEditorStateVarEntry[] {
  const progress = exercise.progress;
  if (progress == null || isInheritedCopy(exercise)) {
    return [];
  }
  return ObjectUtils_entries(progress.state).map(([name, value]) => ({
    name,
    value: ProgramStateValue_print(value),
    userPrompted: !!progress.stateMetadata[name]?.userPrompted,
  }));
}

export function ProgramStateVars_modalData(exercise: IPlannerProgramExercise): IStateVarsModalData {
  return {
    ...LiftoEditorStateVars_context(exercise),
    entries: ProgramStateVars_entries(exercise),
    hasUnparsed: false,
    exerciseType: exercise.exerciseType,
  };
}

export function ProgramStateVars_rewrite(
  planner: IPlannerProgram,
  target: IProgramStateVarsTarget,
  args: string,
  settings: ISettings
): IProgramRewriteResult {
  if (args === LiftoEditorStateVars_print(LiftoEditorStateVars_fromEntries(target.entries))) {
    return { planner };
  }
  const { state, stateMetadata } = PlannerStateVars_fromArgs(args.split(",").filter((arg) => arg.trim() !== ""));
  return ProgramRewrite_instances(planner, settings, (evaluated) => {
    PP_iterate2(evaluated.weeks, (exercise) => {
      const progress = exercise.progress;
      if (progress?.type !== "custom") {
        return;
      }
      if (exercise.key === target.exerciseKey) {
        progress.state = ObjectUtils_clone(state);
        progress.stateMetadata = ObjectUtils_clone(stateMetadata);
      } else if (isInheritedCopy(exercise)) {
        // The printer writes a copy that differs from its source as an override, so a stale one would pin the old value.
        progress.state = {};
        progress.stateMetadata = {};
      }
    });
  });
}

function isInheritedCopy(exercise: IPlannerProgramExercise): boolean {
  return exercise.progress?.reuse?.source === "overall";
}
