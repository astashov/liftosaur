import { useCallback, useRef } from "react";
import { lb } from "lens-shmens";
import { IPlannerProgramExercise, IPlannerState } from "../../pages/planner/models/types";
import {
  IProgramStateVarsTarget,
  ProgramStateVars_modalData,
  ProgramStateVars_rewrite,
} from "../../models/programStateVars";
import { useModal } from "../../navigation/ModalStateContext";
import { IPlannerProgram, ISettings } from "../../types";
import { Dialog_alert } from "../../utils/dialog";
import { ILensDispatch } from "../../utils/useLensReducer";

export function useEditProgramStateVars(
  programId: string,
  planner: IPlannerProgram,
  settings: ISettings,
  plannerDispatch: ILensDispatch<IPlannerState>
): (exercise: IPlannerProgramExercise) => void {
  const targetRef = useRef<IProgramStateVarsTarget | undefined>(undefined);
  const openStateVars = useModal("stateVarsModal", (args) => {
    if (targetRef.current == null) {
      return;
    }
    const result = ProgramStateVars_rewrite(planner, targetRef.current, args, settings);
    if ("error" in result) {
      Dialog_alert(result.error.message);
    } else if (result.planner !== planner) {
      plannerDispatch(
        lb<IPlannerState>().p("current").p("program").p("planner").record(result.planner),
        "Update state variables"
      );
    }
  });
  return useCallback(
    (exercise: IPlannerProgramExercise) => {
      const data = ProgramStateVars_modalData(exercise);
      targetRef.current = { programId, exerciseKey: exercise.key, entries: data.entries };
      openStateVars(data);
    },
    [programId, openStateVars]
  );
}
