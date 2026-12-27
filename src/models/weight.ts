import { CollectionUtils_sort } from "../utils/collection";

import { IWeight, IUnit, ISettings, IPlate, IPercentage, IExerciseType, IEquipmentSetup, I1RMFormula } from "../types";
import { Rm1Formula_fromSettings } from "./rm1Formula";
import { n, MathUtils_roundTo005, MathUtils_round, MathUtils_roundFloat, MathUtils_roundTo000005 } from "../utils/math";
import {
  Equipment_getUnitOrDefaultForExerciseType,
  Equipment_getEquipmentDataForExerciseType,
  Equipment_setupIn,
} from "./equipment";
import {
  EquipmentLoadSolver_next,
  EquipmentLoadSolver_previous,
  EquipmentLoadSolver_realize,
  EquipmentLoadSolver_select,
  IEquipmentLoad,
  IEquipmentLoadQuery,
} from "./equipmentLoadSolver";
import { Exercise_get, Exercise_onerm, Exercise_defaultRounding } from "./exercise";

const prebuiltWeights: Partial<Record<string, IWeight>> = {};

export function Weight_display(weight: IWeight | IPercentage | number, withUnit: boolean = true): string {
  if (typeof weight === "number") {
    return `${weight}`;
  } else if (Weight_isPct(weight)) {
    return `${weight.value}${withUnit ? "%" : ""}`;
  } else {
    return `${parseFloat(weight.value.toFixed(2)).toString()}${withUnit ? ` ${weight.unit}` : ""}`;
  }
}

export function Weight_rpePct(reps: number, rpe: number, formula: I1RMFormula): IPercentage {
  return Weight_buildPct(MathUtils_roundTo005(Weight_rpeMultiplier(reps, rpe, formula) * 100));
}

export function Weight_evaluateWeight(
  weight: IWeight | IPercentage,
  exerciseType: IExerciseType,
  settings: ISettings
): IWeight {
  if (Weight_is(weight)) {
    return weight;
  } else if (Weight_isPct(weight)) {
    const exercise = Exercise_get(exerciseType, settings.exercises);
    const onerm = Exercise_onerm(exercise, settings);
    return Weight_multiply(onerm, weight.value / 100);
  } else {
    const unit = Equipment_getUnitOrDefaultForExerciseType(settings, exerciseType);
    return Weight_build(0, unit);
  }
}

export function Weight_smartConvert(weight: IWeight, toUnit: IUnit): IWeight {
  if (weight.unit === toUnit) {
    return weight;
  }
  const value = weight.value;
  if (weight.unit === "kg") {
    if (value < 15) {
      return Weight_build(value * 2, toUnit);
    } else {
      return Weight_build(MathUtils_round(value * 2.25, 5), toUnit);
    }
  } else {
    if (value < 15) {
      return Weight_build(MathUtils_round(value / 2, 0.25), toUnit);
    } else {
      return Weight_build(MathUtils_round(value / 2.25, 2.5), toUnit);
    }
  }
}

export function Weight_oppositeUnit(unit: IUnit): IUnit {
  return unit === "kg" ? "lb" : "kg";
}

export function Weight_print(weight: IWeight | IPercentage | number): string {
  if (typeof weight === "number") {
    return `${n(weight)}`;
  } else {
    return `${n(weight.value)}${weight.unit}`;
  }
}

export function Weight_printNull(weight: IWeight | IPercentage | number | undefined): string {
  if (weight == null) {
    return "";
  } else if (typeof weight === "number") {
    return `${n(weight)}`;
  } else {
    return `${n(weight.value)}${weight.unit}`;
  }
}

export function Weight_parsePct(str?: string): IPercentage | IWeight | undefined {
  if (str == null) {
    return undefined;
  }
  const match = str.match(/^([\-+]?[0-9.]+)%$/);
  if (match) {
    return Weight_buildPct(MathUtils_roundFloat(parseFloat(match[1]), 2));
  } else {
    return Weight_parse(str);
  }
}

export function Weight_parse(str: string): IWeight | undefined {
  const match = str.match(/^([\-+]?[0-9.]+)\s*(kg|lb)$/);
  if (match) {
    return Weight_build(MathUtils_roundFloat(parseFloat(match[1]), 2), match[2] as IUnit);
  } else {
    return undefined;
  }
}

// Unlike Weight_parse, the number must be a well-formed decimal — strings like "...lb", "+.kg",
// or "1.2.3lb" are rejected instead of silently coercing to 0 or a truncated value.
export function Weight_strictParse(str: string): IWeight | undefined {
  const match = str.match(/^([\-+]?(?:[0-9]+(?:\.[0-9]+)?|\.[0-9]+))\s*(kg|lb)$/);
  if (!match) {
    return undefined;
  }
  const value = parseFloat(match[1]);
  if (!isFinite(value)) {
    return undefined;
  }
  return Weight_build(MathUtils_roundFloat(value, 2), match[2] as IUnit);
}

export function Weight_printOrNumber(weight: IWeight | IPercentage | number): string {
  return typeof weight === "number" ? `${weight}` : Weight_print(weight);
}

export function Weight_buildPct(value: number): IPercentage {
  return { value, unit: "%" };
}

export function Weight_buildAny(value: number, unit: IUnit | "%"): IWeight | IPercentage {
  if (unit === "%") {
    return Weight_buildPct(value);
  } else {
    return Weight_build(value, unit);
  }
}

export function Weight_build(value: number, unit: IUnit): IWeight {
  const key = `${value}_${unit}`;
  const prebuiltWeight = prebuiltWeights[key];
  if (prebuiltWeight != null) {
    return prebuiltWeight;
  } else {
    const v = { value: typeof value === "string" ? parseFloat(value) : value, unit };
    prebuiltWeights[`${value}_${unit}`] = v;
    return v;
  }
}

export function Weight_clone(value: IWeight): IWeight {
  return Weight_build(value.value, value.unit);
}

export function Weight_isOrPct(object: unknown): object is IWeight | IPercentage {
  const objWeight = object as IWeight | IPercentage;
  return (
    objWeight &&
    typeof objWeight === "object" &&
    "unit" in objWeight &&
    "value" in objWeight &&
    (objWeight.unit === "kg" || objWeight.unit === "lb" || objWeight.unit === "%")
  );
}

export function Weight_is(object: unknown): object is IWeight {
  const objWeight = object as IWeight;
  return (
    objWeight &&
    typeof objWeight === "object" &&
    "unit" in objWeight &&
    "value" in objWeight &&
    (objWeight.unit === "kg" || objWeight.unit === "lb")
  );
}

export function Weight_isPct(object: unknown): object is IPercentage {
  const objWeight = object as IPercentage;
  return (
    objWeight && typeof objWeight === "object" && "unit" in objWeight && "value" in objWeight && objWeight.unit === "%"
  );
}

export function Weight_round(weight: IWeight, settings: ISettings, unit: IUnit, exerciseType?: IExerciseType): IWeight {
  if (exerciseType == null) {
    return Weight_roundTo005(weight);
  }
  return Weight_calculatePlates(weight, settings, unit, exerciseType).totalWeight;
}

function stepWeight(
  weight: IWeight,
  settings: ISettings,
  exerciseType: IExerciseType | undefined,
  direction: 1 | -1
): IWeight {
  const equipmentData = exerciseType ? Equipment_getEquipmentDataForExerciseType(settings, exerciseType) : undefined;
  if (equipmentData != null) {
    const setup = Equipment_setupIn(equipmentData, equipmentData.unit ?? weight.unit);
    const query = { bodyweight: settings.currentBodyweight };
    const rounded = EquipmentLoadSolver_select(setup, weight, query).total;
    return direction === 1
      ? EquipmentLoadSolver_next(setup, rounded, query)
      : EquipmentLoadSolver_previous(setup, rounded, query);
  }
  const roundWeight = Weight_round(weight, settings, weight.unit, exerciseType);
  const rounding = exerciseType ? Exercise_defaultRounding(exerciseType, settings) : 1;
  return Weight_build(roundWeight.value + direction * rounding, roundWeight.unit);
}

export function Weight_increment(weight: IWeight, settings: ISettings, exerciseType?: IExerciseType): IWeight {
  return stepWeight(weight, settings, exerciseType, 1);
}

export function Weight_decrement(weight: IWeight, settings: ISettings, exerciseType?: IExerciseType): IWeight {
  return stepWeight(weight, settings, exerciseType, -1);
}

export function Weight_getOneRepMax(weight: IWeight, reps: number, formula: I1RMFormula, rpe?: number): IWeight {
  if (reps === 0) {
    return Weight_build(0, weight.unit);
  } else if (reps === 1) {
    return weight;
  } else {
    return Weight_roundTo005(Weight_divide(weight, Weight_rpeMultiplier(reps, rpe ?? 10, formula)));
  }
}

export function Weight_getNRepMax(oneRepMax: IWeight, reps: number, formula: I1RMFormula): IWeight {
  if (reps === 0) {
    return Weight_build(0, oneRepMax.unit);
  } else if (reps === 1) {
    return oneRepMax;
  } else {
    return Weight_roundTo005(Weight_multiply(oneRepMax, Weight_rpeMultiplier(reps, 10, formula)));
  }
}

export function Weight_getTrainingMax(weight: IWeight, reps: number, settings: ISettings): IWeight {
  const oneRepMax = Weight_getOneRepMax(weight, reps, Rm1Formula_fromSettings(settings));
  return Weight_round(Weight_multiply(oneRepMax, 0.9), settings, weight.unit);
}

export function Weight_platesWeight(plates: IPlate[]): IWeight {
  const unit = plates[0]?.weight.unit || "lb";
  return plates.reduce(
    (memo, plate) => Weight_add(memo, Weight_multiply(plate.weight, plate.num)),
    Weight_build(0, unit)
  );
}

export function Weight_roundTo005(weight: IWeight): IWeight {
  return Weight_build(MathUtils_roundTo005(weight.value), weight.unit);
}

export function Weight_roundTo000005(weight: IWeight): IWeight {
  return Weight_build(MathUtils_roundTo000005(weight.value), weight.unit);
}

interface IPlatesCalculation {
  plates: IPlate[];
  totalWeight: IWeight;
  load?: IEquipmentLoad;
}

export function Weight_loadPlates(load: IEquipmentLoad): IPlate[] {
  const instruction = load.instruction;
  if (instruction?.type !== "plates" || instruction.horns.length !== 1) {
    return [];
  }
  return instruction.horns[0].plates.map((p) => ({
    weight: Weight_build(p.weight, load.unit),
    num: p.num * instruction.sides,
  }));
}

function calculateLoad(
  allWeight: IWeight,
  settings: ISettings,
  units: IUnit,
  exerciseType: IExerciseType,
  warmup?: IEquipmentLoadQuery["warmup"]
): IPlatesCalculation {
  const equipmentData = Equipment_getEquipmentDataForExerciseType(settings, exerciseType);
  if (equipmentData == null) {
    const rounding = Exercise_defaultRounding(exerciseType, settings);
    const rounded = Weight_build(MathUtils_round(allWeight.value, rounding), allWeight.unit);
    return { plates: [], totalWeight: rounded };
  }
  const setup = Equipment_setupIn(equipmentData, units);
  const load = EquipmentLoadSolver_select(setup, allWeight, { bodyweight: settings.currentBodyweight, warmup });
  return { plates: Weight_loadPlates(load), totalWeight: load.total, load };
}

export function Weight_calculatePlates(
  allWeight: IWeight,
  settings: ISettings,
  units: IUnit,
  exerciseType: IExerciseType
): IPlatesCalculation {
  return calculateLoad(allWeight, settings, units, exerciseType);
}

export function Weight_roundWarmup(
  weight: IWeight,
  settings: ISettings,
  unit: IUnit,
  exerciseType: IExerciseType | undefined,
  firstWorkingWeight: IWeight | undefined
): IWeight {
  const converted = Weight_convertTo(weight, unit);
  if (exerciseType == null) {
    return Weight_roundTo005(converted);
  }
  return calculateLoad(converted, settings, unit, exerciseType, { firstWorkingWeight }).totalWeight;
}

export function Weight_setupForExercise(
  weight: IWeight,
  settings: ISettings,
  exerciseType: IExerciseType
): IEquipmentSetup | undefined {
  const equipmentData = Equipment_getEquipmentDataForExerciseType(settings, exerciseType);
  return equipmentData != null ? Equipment_setupIn(equipmentData, equipmentData.unit ?? weight.unit) : undefined;
}

export function Weight_realizeLoad(
  weight: IWeight,
  settings: ISettings,
  exerciseType: IExerciseType,
  isWarmup: boolean
): IEquipmentLoad | undefined {
  const setup = Weight_setupForExercise(weight, settings, exerciseType);
  if (setup == null) {
    return undefined;
  }
  return EquipmentLoadSolver_realize(setup, weight, {
    bodyweight: settings.currentBodyweight,
    ...(isWarmup ? { warmup: {} } : {}),
  });
}

export function Weight_abs(weight: IWeight): IWeight {
  return Weight_build(Math.abs(weight.value), weight.unit);
}

export function Weight_invert(weight: IWeight): IWeight {
  return Weight_build(-weight.value, weight.unit);
}

export function Weight_add(weight: IWeight, value: IWeight | number): IWeight {
  return Weight_operation(weight, value, (a, b) => a + b);
}

export function Weight_subtract(weight: IWeight, value: IWeight | number): IWeight {
  return Weight_operation(weight, value, (a, b) => a - b);
}

export function Weight_multiply(weight: IWeight, value: IWeight | number): IWeight {
  return Weight_operation(weight, value, (a, b) => a * b);
}

export function Weight_divide(weight: IWeight, value: IWeight | number): IWeight {
  return Weight_operation(weight, value, (a, b) => a / b);
}

export function Weight_gt(weight: IWeight | number | IPercentage, value: IWeight | number | IPercentage): boolean {
  return comparison(weight, value, (a, b) => a > b);
}

export function Weight_lt(weight: IWeight | number | IPercentage, value: IWeight | number | IPercentage): boolean {
  return comparison(weight, value, (a, b) => a < b);
}

export function Weight_gte(weight: IWeight | number | IPercentage, value: IWeight | number | IPercentage): boolean {
  return comparison(weight, value, (a, b) => a >= b);
}

export function Weight_lte(weight: IWeight | number | IPercentage, value: IWeight | number | IPercentage): boolean {
  return comparison(weight, value, (a, b) => a <= b);
}

export function Weight_eqNull(
  weight: IWeight | number | IPercentage | undefined,
  value: IWeight | number | IPercentage | undefined
): boolean {
  if (weight == null && value == null) {
    return true;
  } else if (weight == null && value != null) {
    return false;
  } else if (weight != null && value == null) {
    return false;
  } else {
    return comparison(weight!, value!, (a, b) => a === b);
  }
}

export function Weight_eq(weight: IWeight | number | IPercentage, value: IWeight | number | IPercentage): boolean {
  return comparison(weight, value, (a, b) => a === b);
}

export function Weight_eqeq(weight: IWeight, value: IWeight): boolean {
  return weight.value === value.value && weight.unit === value.unit;
}

export function Weight_max(weights: IWeight[]): IWeight | undefined {
  return CollectionUtils_sort(weights, Weight_compareReverse)[0];
}

export function Weight_roundConvertTo(
  weight: IWeight,
  settings: ISettings,
  unit: IUnit,
  exerciseType?: IExerciseType
): IWeight {
  return Weight_round(Weight_convertTo(weight, unit), settings, unit, exerciseType);
}

export function Weight_type(value: number | IWeight | IPercentage): "weight" | "percentage" | "number" {
  if (typeof value === "number") {
    return "number";
  } else if (Weight_isPct(value)) {
    return "percentage";
  } else {
    return "weight";
  }
}

export function Weight_convertTo(weight: IWeight, unit: IUnit): IWeight;
export function Weight_convertTo(weight: IPercentage, unit: "%" | IUnit): IPercentage;
export function Weight_convertTo(weight: number, unit: IUnit): number;
export function Weight_convertTo(
  weight: IWeight | number | IPercentage,
  unit: IUnit | "%"
): IWeight | number | IPercentage {
  if (typeof weight === "number") {
    return weight;
  } else if (weight.unit === "%" || unit === "%") {
    return weight;
  } else {
    if (weight.unit === unit) {
      return weight;
    } else if (weight.unit === "kg" && unit === "lb") {
      return Weight_build(Math.round((weight.value * 2.205) / 0.5) * 0.5, unit);
    } else {
      return Weight_build(Math.round(weight.value / 2.205 / 0.5) * 0.5, unit);
    }
  }
}

// Weight_convertTo snaps to 0.5, which suits gym loads but loses precision on body measurements.
export function Weight_preciseConvertTo(weight: IWeight, unit: IUnit): IWeight {
  if (weight.unit === unit) {
    return weight;
  }
  const value = unit === "lb" ? weight.value * 2.205 : weight.value / 2.205;
  return Weight_roundTo005(Weight_build(value, unit));
}

export function Weight_compare(a: IWeight, b: IWeight): number {
  return a.value - Weight_convertTo(b, a.unit).value;
}

export function Weight_compareReverse(a: IWeight, b: IWeight): number {
  return Weight_convertTo(b, a.unit).value - a.value;
}

function comparison(
  weight: IWeight | number | IPercentage,
  value: IWeight | number | IPercentage,
  o: (a: number, b: number) => boolean
): boolean {
  if (typeof weight === "number" && typeof value === "number") {
    return o(weight, value);
  } else if (typeof weight === "number" && typeof value !== "number") {
    return o(weight, value.value);
  } else if (typeof weight !== "number" && typeof value === "number") {
    return o(weight.value, value);
  } else if (typeof weight !== "number" && typeof value !== "number") {
    if (weight.unit === "%" && value.unit === "%") {
      return o(weight.value, value.value);
    } else if (Weight_is(weight) && Weight_is(value)) {
      return o(weight.value, Weight_convertTo(value, weight.unit).value);
    } else {
      return false;
    }
  } else {
    return false;
  }
}

export function Weight_applyOp(
  onerm: IWeight | undefined,
  oldValue: IWeight | number | IPercentage,
  value: IWeight | number | IPercentage,
  opr: "+=" | "-=" | "*=" | "/=" | "="
): IWeight | number | IPercentage {
  if (opr === "=") {
    return value;
  } else if (opr === "+=") {
    return Weight_op(onerm, oldValue, value, (a, b) => a + b);
  } else if (opr === "-=") {
    return Weight_op(onerm, oldValue, value, (a, b) => a - b);
  } else if (opr === "*=") {
    return Weight_op(onerm, oldValue, value, (a, b) => MathUtils_roundTo005(a * b));
  } else {
    return Weight_op(onerm, oldValue, value, (a, b) => MathUtils_roundTo005(a / b));
  }
}

export function Weight_op(
  onerm: IWeight | undefined,
  a: IWeight | number | IPercentage,
  b: IWeight | number | IPercentage,
  o: (x: number, y: number) => number
): IWeight | number | IPercentage {
  if (typeof a === "number" && typeof b === "number") {
    return o(a, b);
  }
  if (typeof a === "number" && Weight_isPct(b)) {
    return Weight_buildPct(o(a, b.value));
  }
  if (typeof a === "number" && Weight_is(b)) {
    return Weight_operation(a, b, o);
  }

  if (Weight_isPct(a) && typeof b === "number") {
    return Weight_buildPct(o(a.value, b));
  }
  if (Weight_isPct(a) && Weight_isPct(b)) {
    return Weight_buildPct(o(a.value, b.value));
  }
  if (Weight_isPct(a) && Weight_is(b)) {
    const aWeight = onerm ? Weight_multiply(onerm, a.value / 100) : MathUtils_roundFloat(a.value / 100, 4);
    return Weight_operation(aWeight, b, o);
  }

  if (Weight_is(a) && typeof b === "number") {
    return Weight_operation(a, b, o);
  }
  if (Weight_is(a) && Weight_isPct(b)) {
    const bWeight = onerm ? Weight_multiply(onerm, b.value / 100) : MathUtils_roundFloat(b.value / 100, 4);
    return Weight_operation(a, bWeight, o);
  }
  if (Weight_is(a) && Weight_is(b)) {
    return Weight_operation(a, b, o);
  }

  throw new Error(`Can't apply operation to ${a} and ${b}`);
}

export function Weight_operation(
  weight: IWeight,
  value: IWeight | number,
  o: (a: number, b: number) => number
): IWeight;
export function Weight_operation(
  weight: IWeight | number,
  value: IWeight,
  o: (a: number, b: number) => number
): IWeight;
export function Weight_operation(
  weight: IWeight | number,
  value: IWeight | number,
  o: (a: number, b: number) => number
): IWeight {
  if (typeof weight === "number" && typeof value !== "number") {
    return Weight_build(o(weight, value.value), value.unit);
  } else if (typeof weight !== "number" && typeof value === "number") {
    return Weight_build(o(weight.value, value), weight.unit);
  } else if (typeof weight !== "number" && typeof value !== "number") {
    return Weight_build(o(weight.value, Weight_convertTo(value, weight.unit).value), weight.unit);
  } else {
    throw new Error("Weight.operation should never work with numbers only");
  }
}

export function Weight_convertToWeight(onerm: IWeight, value: IWeight | number | IPercentage, unit: IUnit): IWeight {
  if (typeof value === "number") {
    return Weight_build(value, unit);
  } else if (Weight_isPct(value)) {
    return Weight_convertTo(Weight_multiply(onerm, MathUtils_roundFloat(value.value / 100, 4)), unit);
  } else {
    return value;
  }
}

export function Weight_calculateRepMax(
  knownReps: number,
  knownRpe: number,
  knownWeight: number,
  targetReps: number,
  targetRpe: number,
  formula: I1RMFormula
): number {
  const knownRpeMultiplier = Weight_rpeMultiplier(knownReps, knownRpe, formula);
  const onerm = knownWeight / knownRpeMultiplier;
  const targetRpeMultiplier = Weight_rpeMultiplier(targetReps, targetRpe, formula);
  return Math.round(onerm * targetRpeMultiplier);
}

export function Weight_rpeMultiplier(reps: number, rpe: number, formula: I1RMFormula): number {
  if (reps === 1 && rpe === 10) {
    return 1;
  }
  reps = Math.max(Math.min(reps, MAX_RPE_REPS), 1);
  rpe = Math.max(Math.min(rpe, 10), 1);
  const repsToFailure = reps + 10 - rpe;
  switch (formula) {
    case "rts":
      return Weight_rtsMultiplier(reps, rpe);
    case "epley":
      return 1 / (1 + repsToFailure / 30);
    case "brzycki":
      return (37 - Math.min(repsToFailure, BRZYCKI_MAX_REPS)) / 36;
    case "lombardi":
      return Math.pow(repsToFailure, -0.1);
  }
}

function Weight_rtsMultiplier(reps: number, rpe: number): number {
  const x = 10.0 - rpe + (reps - 1);
  // The RTS chart covers 1-12 reps at RPE 6-10 (x <= 15). Its straight-line fit reaches 0 at x ≈ 37.
  if (x >= RTS_CHART_EDGE) {
    return Weight_rtsChartFit(RTS_CHART_EDGE) * Weight_epleyRatio(RTS_CHART_EDGE, x);
  }
  return Weight_rtsChartFit(x);
}

const MAX_RPE_REPS = 30;
const BRZYCKI_MAX_REPS = 30;
const RTS_CHART_EDGE = 16;

function Weight_epleyRatio(fromX: number, toX: number): number {
  return (30 + fromX + 1) / (30 + toX + 1);
}

function Weight_rtsChartFit(x: number): number {
  // The formula is taken from
  // https://gitlab.com/openpowerlifting/plsource/-/blob/ba5194be6daa08d082bb1b7959d6f47b82e7802c/static/rpe-calc/index.html#L224
  const intersection = 2.92;
  if (x <= intersection) {
    const a = 0.347619;
    const b = -4.60714;
    const c = 99.9667;
    return (a * x * x + b * x + c) / 100;
  } else {
    const m = -2.64249;
    const b = 97.0955;
    return (m * x + b) / 100;
  }
}

export const Weight_zero: IWeight = { value: 0, unit: "lb" } as const;
