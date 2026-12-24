import "./models/state";
import { ScriptRunner } from "./parser";
import { IScriptBindings, Progress_createScriptFunctions, Progress_emptyWarmupBindings } from "./models/progress";
import { Settings_build } from "./models/settings";
import { Weight_build } from "./models/weight";

const program = `r[state.foo]`;

const bindings: IScriptBindings = {
  exercise: "",
  day: 1,
  week: 1,
  dayInWeek: 1,
  originalWeights: [
    { value: 40, unit: "lb" },
    { value: 40, unit: "lb" },
    { value: 40, unit: "lb" },
  ],
  weights: [
    { value: 40, unit: "lb" },
    { value: 40, unit: "lb" },
    { value: 40, unit: "lb" },
  ],
  completedWeights: [
    { value: 40, unit: "lb" },
    { value: 40, unit: "lb" },
    { value: 40, unit: "lb" },
  ],
  reps: [1, 2, 3],
  minReps: [1, 2, 3],
  amraps: [0, 0, 0],
  logrpes: [0, 0, 0],
  askweights: [0, 0, 0],
  RPE: [0, 0, 0],
  timers: [0, 0, 0],
  setTime: [0, 0, 0],
  completedSetTime: [0, 0, 0],
  completedSetTimeLeft: [0, 0, 0],
  completedRPE: [0, 0, 0],
  completedReps: [1, 2, 3],
  completedRepsLeft: [0, 0, 0],
  isCompleted: [1, 1, 1],
  w: [
    { value: 40, unit: "lb" },
    { value: 40, unit: "lb" },
    { value: 40, unit: "lb" },
  ],
  cw: [
    { value: 40, unit: "lb" },
    { value: 40, unit: "lb" },
    { value: 40, unit: "lb" },
  ],
  r: [1, 2, 3],
  cr: [1, 2, 3],
  mr: [1, 2, 3],
  ns: 3,
  programNumberOfSets: 3,
  numberOfSets: 3,
  completedNumberOfSets: 3,
  setIndex: 1,
  status: 0,
  ...Progress_emptyWarmupBindings(),
  setVariationIndex: 1,
  exerciseVariationIndex: 1,
  bodyweight: Weight_build(0, "lb"),
  descriptionIndex: 1,
  rm1: Weight_build(100, "lb"),
};

const fns = Progress_createScriptFunctions(Settings_build());

const state = { foo: 2 };

const scriptRunner = new ScriptRunner(program, state, {}, { kind: "progress", mode: "planner", bindings, fns }, "lb", {
  unit: "lb",
  prints: [],
});
console.log("\n\nRunning...\n\n");
const result = scriptRunner.execute();
console.log("\n\nResult:\n\n");
console.log(result);
console.log(state);
