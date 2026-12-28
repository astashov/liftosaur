// import util from "util";
import { SyntaxNode } from "@lezer/common";
import { ILiftoscriptErrorDetails } from "./syntaxErrorTypes";
import { IScriptBindings, IScriptFnContext } from "./models/progress";
import { LiftoscriptSetWrites_canWrite } from "./models/liftoscriptSetWrites";
import { SetStatus_clampValue } from "./models/setStatus";
import {
  IScriptFunctionTable,
  IScriptFnName,
  IScriptStaticType,
  LiftoscriptFns_isFnName,
  LiftoscriptFns_arity,
  LiftoscriptFns_argSignature,
  LiftoscriptFns_isValidArg,
  LiftoscriptFns_acceptsTypeAt,
  LiftoscriptFns_bindingStaticType,
  LiftoscriptFns_writableWarmupBindings,
  liftoscriptGapAwareFnNames,
} from "./liftoscriptFns";
import {
  ILiftoscriptDashboardBindings,
  ILiftoscriptEnvironment,
  ILiftoscriptExecution,
  LiftoscriptEnvironment_of,
} from "./liftoscriptEnvironment";
import {
  Weight_gt,
  Weight_lt,
  Weight_gte,
  Weight_lte,
  Weight_eq,
  Weight_build,
  Weight_print,
  Weight_smartConvert,
  Weight_is,
  Weight_isPct,
  Weight_buildAny,
  Weight_applyOp,
  Weight_convertToWeight,
  Weight_buildPct,
  Weight_op,
  Weight_convertTo,
} from "./models/weight";
import { IProgramState, IWeight, IUnit, IPercentage } from "./types";
import { CollectionUtils_compact } from "./utils/collection";
import { MathUtils_applyOp, MathUtils_round, MathUtils_clamp, MathUtils_roundFloat } from "./utils/math";
import { IProgramMode } from "./models/program";
import { parser as LiftoscriptParser } from "./liftoscript";
import { LiftoscriptPrint_formatValue } from "./liftoscriptPrint";
import { ClimbingGrade } from "./models/climbingGrade";
import { ClimbingGrade_fromData, ClimbingGrade_isData, ClimbingGrade_parse } from "./models/climbingGradeParse";
import { IOrdinalOp, Ordinal_compare } from "./models/ordinal";

export enum NodeName {
  LineComment = "LineComment",
  Program = "Program",
  BinaryExpression = "BinaryExpression",
  Plus = "Plus",
  Times = "Times",
  Cmp = "Cmp",
  AndOr = "AndOr",
  NumberExpression = "NumberExpression",
  Number = "Number",
  Percentage = "Percentage",
  String = "String",
  UnclosedString = "UnclosedString",
  WeightExpression = "WeightExpression",
  ClimbingGradeLiteral = "ClimbingGrade",
  ParenthesisExpression = "ParenthesisExpression",
  BlockExpression = "BlockExpression",
  Ternary = "Ternary",
  IfExpression = "IfExpression",
  ForExpression = "ForExpression",
  ForInExpression = "ForInExpression",
  If = "If",
  Else = "Else",
  AssignmentExpression = "AssignmentExpression",
  IncAssignmentExpression = "IncAssignmentExpression",
  IncAssignment = "IncAssignment",
  StateVariable = "StateVariable",
  StateVariableIndex = "StateVariableIndex",
  Variable = "Variable",
  BuiltinFunctionExpression = "BuiltinFunctionExpression",
  Keyword = "Keyword",
  VariableExpression = "VariableExpression",
  VariableIndex = "VariableIndex",
  Current = "Current",
  Wildcard = "Wildcard",
  UnaryExpression = "UnaryExpression",
  Not = "Not",
  Unit = "Unit",
}

export type IAssignmentOp = "+=" | "-=" | "*=" | "/=" | "=";

export type ILiftoscriptScalar = number | boolean | string | IWeight | IPercentage | ClimbingGrade;
export type ILiftoscriptValue = ILiftoscriptScalar | (IWeight | IPercentage | number | undefined)[];
type ILiftoscriptVarValue = number | string | IWeight | IPercentage | ClimbingGrade;
type ILiftoscriptGap = undefined;

export class LiftoscriptSyntaxError extends SyntaxError {
  public readonly line: number;
  public readonly offset: number;
  public readonly from: number;
  public readonly to: number;
  public readonly details: ILiftoscriptErrorDetails;

  constructor(
    message: string,
    line: number,
    offset: number,
    from: number,
    to: number,
    details: ILiftoscriptErrorDetails
  ) {
    super(message);
    this.line = line;
    this.offset = offset;
    this.from = from;
    this.to = to;
    this.details = details;
  }
}

const DEFAULT_WARMUP_REPS = 5;

function getChildren(node: SyntaxNode): SyntaxNode[] {
  const cur = node.cursor();
  const result: SyntaxNode[] = [];
  if (!cur.firstChild()) {
    return result;
  }
  do {
    result.push(cur.node);
  } while (cur.nextSibling());
  return result;
}

function comparing(
  left: number | IWeight | IPercentage | (number | IWeight | IPercentage | undefined)[],
  right: number | IWeight | IPercentage | (number | IWeight | IPercentage | undefined)[],
  operator: ">" | "<" | ">=" | "<=" | "==" | "!=",
  isGapFalse: boolean
): boolean {
  function comparator(
    one: number | IWeight | IPercentage | undefined,
    two: number | IWeight | IPercentage | undefined
  ): boolean {
    if (isGapFalse && (one == null || two == null)) {
      return false;
    }
    const l = one ?? 0;
    const r = two ?? 0;
    switch (operator) {
      case ">":
        return Weight_gt(l, r);
      case "<":
        return Weight_lt(l, r);
      case ">=":
        return Weight_gte(l, r);
      case "<=":
        return Weight_lte(l, r);
      case "==":
        return Weight_eq(l, r);
      case "!=":
        return !Weight_eq(l, r);
    }
  }

  if (Array.isArray(left) && Array.isArray(right)) {
    return left.every((l, i) => comparator(l, right[i]));
  } else if (Array.isArray(left) && !Array.isArray(right)) {
    return left.every((l) => comparator(l, right));
  } else if (!Array.isArray(left) && Array.isArray(right)) {
    return right.every((r) => comparator(left, r));
  } else if (!Array.isArray(left) && !Array.isArray(right)) {
    return comparator(left, right);
  } else {
    throw new Error("Impossible case");
  }
}

function assert(name: string): never {
  throw new LiftoscriptSyntaxError(`Missing required nodes for ${name}, this should never happen`, 0, 0, 0, 1, {
    type: "internal",
    data: { node: name },
  });
}

export interface ILiftoscriptVariableValue<T> {
  value: T;
  op: IAssignmentOp;
  target: ("*" | "_" | number)[];
}

export type ILiftoscriptEvaluatorUpdate =
  | { type: "setVariationIndex"; value: ILiftoscriptVariableValue<number> }
  | { type: "exerciseVariationIndex"; value: ILiftoscriptVariableValue<number> }
  | { type: "descriptionIndex"; value: ILiftoscriptVariableValue<number> }
  | { type: "reps"; value: ILiftoscriptVariableValue<number> }
  | { type: "minReps"; value: ILiftoscriptVariableValue<number> }
  | { type: "weights"; value: ILiftoscriptVariableValue<number | IPercentage | IWeight> }
  | { type: "timers"; value: ILiftoscriptVariableValue<number> }
  | { type: "setTime"; value: ILiftoscriptVariableValue<number> }
  | { type: "RPE"; value: ILiftoscriptVariableValue<number> }
  | { type: "logrpes"; value: ILiftoscriptVariableValue<number> }
  | { type: "amraps"; value: ILiftoscriptVariableValue<number> }
  | { type: "askweights"; value: ILiftoscriptVariableValue<number> }
  | { type: "numberOfSets"; value: ILiftoscriptVariableValue<number> };

export class LiftoscriptEvaluator {
  private readonly script: string;
  private readonly state: IProgramState;
  private readonly otherStates: Record<number, IProgramState>;
  private readonly execution: ILiftoscriptExecution;
  private readonly allBindings: IScriptBindings | ILiftoscriptDashboardBindings;
  private readonly fns: IScriptFunctionTable;
  private readonly fnContext: IScriptFnContext;
  private readonly unit: IUnit;
  private readonly mode: IProgramMode;
  private readonly environment: ILiftoscriptEnvironment;
  private readonly vars: Record<string, ILiftoscriptVarValue | ILiftoscriptGap> = {};
  private loopSteps = 0;
  public readonly updates: ILiftoscriptEvaluatorUpdate[] = [];
  private wroteWarmups = false;

  public get didWriteWarmups(): boolean {
    return this.wroteWarmups;
  }

  constructor(
    script: string,
    state: IProgramState,
    otherStates: Record<number, IProgramState>,
    execution: ILiftoscriptExecution,
    fnContext: IScriptFnContext,
    unit: IUnit
  ) {
    this.script = script;
    this.state = state;
    this.otherStates = otherStates;
    this.execution = execution;
    this.allBindings = execution.bindings;
    this.fns = execution.fns;
    this.fnContext = fnContext;
    this.unit = unit;
    this.mode = execution.kind === "progress" ? execution.mode : "planner";
    this.environment = LiftoscriptEnvironment_of(execution);
  }

  private get bindings(): IScriptBindings {
    if (this.execution.kind !== "progress") {
      assert("progress bindings");
    }
    return this.execution.bindings;
  }

  private get isDashboard(): boolean {
    return this.execution.kind === "dashboard";
  }

  private get rm1(): IWeight | undefined {
    return this.execution.kind === "progress" ? this.execution.bindings.rm1 : undefined;
  }

  public static getValueRaw(script: string, node: SyntaxNode): string {
    return script.slice(node.from, node.to);
  }

  public static getValue(script: string, node: SyntaxNode): string {
    return this.getValueRaw(script, node).replace(/\n/g, "\\n").replace(/\t/g, "\\t");
  }

  private getValue(node: SyntaxNode): string {
    return LiftoscriptEvaluator.getValue(this.script, node);
  }

  public static fromStoredState(value: IProgramState[string]): number | IWeight | IPercentage | ClimbingGrade {
    if (ClimbingGrade_isData(value)) {
      // shortcut: stored grade that no longer parses reads as 0, upgrade to an error once scales change
      return ClimbingGrade_fromData(value) ?? 0;
    }
    return value;
  }

  private error(message: string, node: SyntaxNode, details: ILiftoscriptErrorDetails): never {
    const [line, offset] = this.getLineAndOffset(node);
    throw new LiftoscriptSyntaxError(`${message} (${line}:${offset})`, line, offset, node.from, node.to, details);
  }

  private staticTypeOfNode(node: SyntaxNode): IScriptStaticType | undefined {
    if (node.type.name === NodeName.NumberExpression) {
      return "number";
    } else if (node.type.name === NodeName.WeightExpression) {
      return "weight";
    } else if (node.type.name === NodeName.Percentage) {
      return "percentage";
    } else if (node.type.name === NodeName.String) {
      return "string";
    } else if (node.type.name === NodeName.ParenthesisExpression) {
      const [inner] = getChildren(node);
      return inner != null ? this.staticTypeOfNode(inner) : undefined;
    } else if (node.type.name === NodeName.Ternary) {
      const [, then, or] = getChildren(node);
      const thenType = then != null ? this.staticTypeOfNode(then) : undefined;
      return thenType != null && or != null && this.staticTypeOfNode(or) === thenType ? thenType : undefined;
    } else if (node.type.name === NodeName.BinaryExpression) {
      const [left, operator, right] = getChildren(node);
      if (operator != null && this.getValue(operator) === "+") {
        const isString = [left, right].some((side) => side != null && this.staticTypeOfNode(side) === "string");
        return isString ? "string" : undefined;
      }
    } else if (node.type.name === NodeName.VariableExpression) {
      if (node.getChildren(NodeName.VariableIndex).length > 0) {
        return undefined;
      }
      const nameNode = node.getChild(NodeName.Keyword);
      const name = nameNode != null ? this.getValue(nameNode) : undefined;
      return name != null ? LiftoscriptFns_bindingStaticType(name, this.environment) : undefined;
    }
    return undefined;
  }

  private isStaticString(node: SyntaxNode | null | undefined): boolean {
    return node != null && this.staticTypeOfNode(node) === "string";
  }

  private stringNotAllowed(node: SyntaxNode, target: string): never {
    this.error(`Text can't be used as ${target}`, node, { type: "stringNotAllowed", data: { target } });
  }

  private rejectString<T extends ILiftoscriptValue | ILiftoscriptGap>(
    value: T,
    node: SyntaxNode,
    target: string
  ): Exclude<T, string> {
    if (typeof value === "string") {
      this.stringNotAllowed(node, target);
    }
    return value as Exclude<T, string>;
  }

  private rejectNonNumeric<T extends ILiftoscriptValue | ILiftoscriptGap>(
    value: T,
    node: SyntaxNode,
    target: string
  ): Exclude<T, string | ClimbingGrade> {
    if (value instanceof ClimbingGrade) {
      this.error(`Climbing grades can't be used as ${target}`, node, { type: "invalidClimbingGradeOperation" });
    }
    return this.rejectString(value, node, target) as Exclude<T, string | ClimbingGrade>;
  }

  private validateFnArg(name: IScriptFnName, index: number, node: SyntaxNode, value: unknown): void {
    if (LiftoscriptFns_isValidArg(name, index, value)) {
      return;
    }
    if (Array.isArray(value) && !LiftoscriptFns_acceptsTypeAt(name, index, "array")) {
      const argText = this.getValue(node);
      this.error(
        `Function '${name}' doesn't accept arrays. Use an index to pick one value, like '${argText}[1]'`,
        node,
        { type: "fnArrayArgument", data: { fn: name, argText } }
      );
    }
    const argSignature = LiftoscriptFns_argSignature(name, index);
    const printedValue =
      Weight_is(value) || Weight_isPct(value)
        ? `${Weight_print(value)}`
        : Array.isArray(value)
          ? "an array"
          : String(value);
    this.error(
      `Argument ${index + 1} (${argSignature?.name}) of '${name}' should be ${argSignature?.hint}, but got ${printedValue}`,
      node,
      {
        type: "fnArgumentType",
        data: { fn: name, index, argName: argSignature?.name, hint: argSignature?.hint, got: printedValue },
      }
    );
  }

  private getLineAndOffset(node: SyntaxNode): [number, number] {
    const linesLengths = this.script.split("\n").map((l) => l.length + 1);
    let offset = 0;
    for (let i = 0; i < linesLengths.length; i++) {
      const lineLength = linesLengths[i];
      if (node.from > offset && node.from < offset + lineLength) {
        return [i + 1, node.from - offset];
      }
      offset += lineLength;
    }
    return [linesLengths.length, linesLengths[linesLengths.length - 1]];
  }

  public hasKeyword(expr: SyntaxNode, name: string): boolean {
    const cursor = expr.cursor();
    do {
      if (cursor.node.type.name === NodeName.Keyword) {
        if (this.getValue(cursor.node) === name) {
          return true;
        }
      }
    } while (cursor.next());
    return false;
  }

  private getWeight(expr?: SyntaxNode | null): IWeight | undefined {
    if (expr?.type.name === NodeName.WeightExpression) {
      const numberNode = expr.getChild(NodeName.NumberExpression);
      const unitNode = expr.getChild(NodeName.Unit);
      if (numberNode == null || unitNode == null) {
        assert(NodeName.WeightExpression);
      }
      const num = this.evaluate(numberNode);
      if (typeof num !== "number") {
        this.error("WeightExpression must contain a number", numberNode, { type: "malformedWeight" });
      }
      return Weight_build(num, this.getValue(unitNode) as IUnit);
    } else {
      return undefined;
    }
  }

  public switchWeightsToUnit(programNode: SyntaxNode, toUnit: IUnit): string {
    const cursor = programNode.cursor();
    let script = this.script;
    let shift = 0;
    do {
      if (cursor.node.type.name === NodeName.WeightExpression) {
        const weight = this.getWeight(cursor.node);
        if (weight != null) {
          if (weight.unit !== toUnit) {
            const from = cursor.node.from;
            const to = cursor.node.to;
            const oldWeightStr = Weight_print(weight);
            const newWeightStr = Weight_print(Weight_smartConvert(weight, toUnit));
            script = script.substring(0, from + shift) + newWeightStr + script.substring(to + shift);
            shift = shift + newWeightStr.length - oldWeightStr.length;
          }
        }
      }
    } while (cursor.next());
    return script;
  }

  public getStateVariableKeys(expr: SyntaxNode): Set<string> {
    const cursor = expr.cursor();
    const stateKeys: Set<string> = new Set();
    do {
      if (cursor.node.type.name === NodeName.StateVariable) {
        const stateKey = this.getStateKey(cursor.node);
        if (stateKey != null) {
          stateKeys.add(stateKey);
        }
      }
    } while (cursor.next());
    return stateKeys;
  }

  private getStateKey(expr: SyntaxNode): string | undefined {
    const index = expr.getChild(NodeName.StateVariableIndex);
    if (index == null) {
      const stateKeyNode = expr.getChild(NodeName.Keyword);
      if (stateKeyNode != null) {
        const stateKey = this.getValue(stateKeyNode);
        return stateKey;
      }
    }
    return undefined;
  }

  private checkStaticStrings(node: SyntaxNode): void {
    if (node.type.name === NodeName.BinaryExpression) {
      const [left, operator, right] = getChildren(node);
      if (operator == null || operator.type.name === NodeName.AndOr) {
        return;
      }
      const isLeftString = this.isStaticString(left);
      if (!isLeftString && !this.isStaticString(right)) {
        return;
      }
      const op = this.getValue(operator);
      if (operator.type.name === NodeName.Cmp) {
        const other = isLeftString ? right : left;
        const otherType = other != null ? this.staticTypeOfNode(other) : undefined;
        if (op !== "==" && op !== "!=" && otherType != null && otherType !== "string") {
          this.error(`Can't compare text with '${op}' to a ${otherType}`, operator, {
            type: "stringComparedToNonString",
            data: { op },
          });
        }
      } else if (op !== "+") {
        this.error(`Can't apply '${op}' to text`, operator, { type: "stringOperator", data: { op } });
      }
    } else if (
      node.type.name === NodeName.AssignmentExpression ||
      node.type.name === NodeName.IncAssignmentExpression
    ) {
      const children = getChildren(node);
      const target = children[0];
      const value = children[children.length - 1];
      if (target == null || !this.isStaticString(value)) {
        return;
      }
      if (target.type.name !== NodeName.Variable) {
        this.stringNotAllowed(value, `'${this.getValue(target)}'`);
      }
      const opNode = node.getChild(NodeName.IncAssignment);
      const op = opNode != null ? this.getValue(opNode) : "=";
      if (op !== "=" && op !== "+=") {
        this.error(`Can't apply '${op}' to text`, opNode ?? node, { type: "stringOperator", data: { op } });
      }
    } else if (node.type.name === NodeName.VariableIndex || node.type.name === NodeName.StateVariableIndex) {
      const [inner] = getChildren(node);
      if (this.isStaticString(inner)) {
        this.stringNotAllowed(inner, "an index");
      }
    }
  }

  public parse(expr: SyntaxNode): void {
    const cursor = expr.cursor();
    const vars: IProgramState = {};
    do {
      this.checkStaticStrings(cursor.node);
      if (cursor.node.type.isError) {
        this.error("Syntax error", cursor.node, { type: "parse" });
      } else if (cursor.node.type.name === NodeName.UnclosedString) {
        this.error("This text has no closing quote", cursor.node, { type: "parse" });
      } else if (
        cursor.node.type.name === NodeName.ClimbingGradeLiteral &&
        ClimbingGrade_parse(this.getValue(cursor.node)) == null
      ) {
        const text = this.getValue(cursor.node);
        this.error(`Unknown climbing grade '${text}'`, cursor.node, { type: "unknownClimbingGrade", data: { text } });
      } else if (cursor.node.type.name === NodeName.BuiltinFunctionExpression) {
        const [keyword, ...fnArgs] = getChildren(cursor.node);
        if (keyword == null || keyword.type.name !== NodeName.Keyword) {
          assert(NodeName.BuiltinFunctionExpression);
        }
        const name = this.getValue(keyword);
        if (!LiftoscriptFns_isFnName(name) || !this.environment.fnNames.has(name)) {
          this.error(`Unknown function '${name}'`, keyword, { type: "unknownFunction", data: { name } });
        }
        const arity = LiftoscriptFns_arity(name);
        if (fnArgs.length < arity.min || (arity.max != null && fnArgs.length > arity.max)) {
          const expected = arity.max == null || arity.max === arity.min ? `${arity.min}` : `${arity.min}-${arity.max}`;
          this.error(
            `Function '${name}' expects ${expected} argument${arity.max === 1 ? "" : "s"}, but got ${fnArgs.length}`,
            keyword,
            { type: "fnArity", data: { fn: name, expected, got: fnArgs.length } }
          );
        }
        fnArgs.forEach((fnArg, index) => {
          const staticType = this.staticTypeOfNode(fnArg);
          if (staticType != null && !LiftoscriptFns_acceptsTypeAt(name, index, staticType)) {
            if (staticType === "array") {
              const argText = this.getValue(fnArg);
              this.error(
                `Function '${name}' doesn't accept arrays, and '${argText}' is an array. Use an index to pick one value, like '${argText}[1]'`,
                fnArg,
                { type: "fnArrayArgument", data: { fn: name, argText } }
              );
            } else {
              const argSignature = LiftoscriptFns_argSignature(name, index);
              this.error(
                `Argument ${index + 1} (${argSignature?.name}) of '${name}' should be ${argSignature?.hint}, but '${this.getValue(fnArg)}' is a ${staticType}`,
                fnArg,
                {
                  type: "fnArgumentType",
                  data: {
                    fn: name,
                    index,
                    argName: argSignature?.name,
                    hint: argSignature?.hint,
                    got: staticType,
                  },
                }
              );
            }
          }
        });
      } else if (cursor.node.type.name === NodeName.Percentage && this.isDashboard) {
        this.error(`Percentages can't be used in graph scripts`, cursor.node, { type: "percentageNotAllowed" });
      } else if (
        this.isDashboard &&
        (cursor.node.type.name === NodeName.AssignmentExpression ||
          cursor.node.type.name === NodeName.IncAssignmentExpression) &&
        !this.isDashboardWritable(getChildren(cursor.node)[0])
      ) {
        const target = getChildren(cursor.node)[0];
        const name = target != null ? this.getValue(target) : "";
        this.error(`Cannot assign to '${name}'`, target ?? cursor.node, { type: "readonlyVariable", data: { name } });
      } else if (
        this.mode === "planner" &&
        (cursor.node.type.name === NodeName.AssignmentExpression ||
          cursor.node.type.name === NodeName.IncAssignmentExpression) &&
        this.warmupWriteName(getChildren(cursor.node)[0]) != null
      ) {
        const target = getChildren(cursor.node)[0];
        const name = this.warmupWriteName(target) ?? "";
        this.error(`'${name}' can only be changed in update scripts`, target, {
          type: "readonlyVariable",
          data: { name },
        });
      } else if (cursor.node.type.name === NodeName.ForExpression) {
        const variableNode = cursor.node.getChild(NodeName.Variable);
        if (variableNode != null) {
          vars[this.getValue(variableNode)] = 1;
        }
      } else if (cursor.node.type.name === NodeName.AssignmentExpression) {
        const [variableNode] = getChildren(cursor.node);
        if (variableNode.type.name === NodeName.Variable) {
          vars[this.getValue(variableNode)] = 1;
        } else if (variableNode.type.name === NodeName.VariableExpression) {
          const nameNode = variableNode.getChild(NodeName.Keyword);
          if (nameNode != null) {
            const name = this.getValue(nameNode);
            if (this.mode === "update") {
              if (
                [
                  "reps",
                  "weights",
                  "RPE",
                  "minReps",
                  "numberOfSets",
                  "timers",
                  "setTime",
                  "askweights",
                  "amraps",
                  "logrpes",
                  "status",
                  ...LiftoscriptFns_writableWarmupBindings,
                ].indexOf(name) === -1
              ) {
                this.error(`Cannot assign to '${name}'`, variableNode, { type: "readonlyVariable", data: { name } });
              }
              const indexExprs = variableNode.getChildren(NodeName.VariableIndex);
              if (
                (name === "numberOfSets" || name === "numberOfWarmupSets" || name === "status") &&
                indexExprs.length > 0
              ) {
                this.error(`${name} is not an array`, variableNode, { type: "notAnArray", data: { name } });
              } else if (indexExprs.length > 1) {
                this.error(`Can't assign to set variations, weeks or days here`, variableNode, {
                  type: "indexNotAssignableHere",
                  data: { name },
                });
              }
            }
          }
        }
      } else if (cursor.node.type.name === NodeName.StateVariable) {
        const stateKey = this.getStateKey(cursor.node);
        if (stateKey != null && !(stateKey in this.state)) {
          this.error(`There's no state variable '${stateKey}'`, cursor.node, {
            type: "unknownStateVariable",
            data: { stateKey },
          });
        }
      } else if (cursor.node.type.name === NodeName.Variable) {
        const variableKey = this.getValue(cursor.node);
        if (!(variableKey in vars)) {
          this.error(`There's no variable '${variableKey}'`, cursor.node, {
            type: "unknownVariable",
            data: { name: variableKey },
          });
        }
      } else if (cursor.node.type.name === NodeName.VariableExpression) {
        const [nameNode, indexExpr] = getChildren(cursor.node);
        if (nameNode == null) {
          assert(NodeName.VariableExpression);
        }
        const name = this.getValue(nameNode);
        if (name === "status" && this.mode === "planner" && !this.isDashboard) {
          this.error(`'status' can only be used in update scripts`, nameNode, {
            type: "unknownVariable",
            data: { name },
          });
        }
        if (indexExpr != null) {
          if (!this.environment.indexableBindings.has(name)) {
            this.error(`${name} is not an array variable`, nameNode, { type: "notAnArray", data: { name } });
          }
        } else if (!Object.prototype.hasOwnProperty.call(this.allBindings, name)) {
          this.error(`${name} is not a valid variable`, nameNode, { type: "unknownVariable", data: { name } });
        }
      }
    } while (cursor.next());
  }

  private warmupWriteName(target: SyntaxNode | undefined): string | undefined {
    if (target?.type.name !== NodeName.VariableExpression) {
      return undefined;
    }
    const nameNode = target.getChild(NodeName.Keyword);
    const name = nameNode != null ? this.getValue(nameNode) : undefined;
    return LiftoscriptFns_writableWarmupBindings.find((binding) => binding === name);
  }

  private isDashboardWritable(target: SyntaxNode | undefined): boolean {
    if (target == null) {
      return false;
    }
    if (target.type.name === NodeName.Variable) {
      return true;
    }
    return target.type.name === NodeName.StateVariable && target.getChild(NodeName.StateVariableIndex) == null;
  }

  public static changeWeightsToCompleteWeights(oldScript: string): string {
    const node = LiftoscriptParser.parse(oldScript);
    const cursor = node.cursor();
    let script = oldScript;
    let shift = 0;
    do {
      if (cursor.node.type.name === NodeName.VariableExpression) {
        const keywordNode = cursor.node.getChild(NodeName.Keyword);
        if (keywordNode) {
          const keyword = LiftoscriptEvaluator.getValue(oldScript, keywordNode);
          if (keyword === "weights") {
            const parent = cursor.node.parent;
            if (
              parent != null &&
              !(
                (parent.type.name === NodeName.AssignmentExpression ||
                  parent.type.name === NodeName.IncAssignmentExpression) &&
                parent.firstChild?.from === cursor.node.from &&
                parent.firstChild?.to === cursor.node.to
              )
            ) {
              const from = keywordNode.from;
              const to = keywordNode.to;
              const oldWeightStr = keyword;
              const newWeightStr = "completedWeights";
              script = script.substring(0, from + shift) + newWeightStr + script.substring(to + shift);
              shift = shift + newWeightStr.length - oldWeightStr.length;
            }
          }
        }
      }
    } while (cursor.next());
    return script;
  }

  private evaluateToNumber(expr: SyntaxNode): number {
    const v = this.rejectNonNumeric(this.evaluate(expr), expr, "a number");
    const v1 = Array.isArray(v) ? v[0] : v;
    return Weight_is(v1) ? v1.value : typeof v1 === "number" ? v1 : v1 ? 1 : 0;
  }

  private evaluateToNumberOrWeightOrPercentage(expr: SyntaxNode): number | IWeight | IPercentage {
    const v = this.rejectNonNumeric(this.evaluate(expr), expr, "a number or weight");
    const v1 = Array.isArray(v) ? v[0] : v;
    return Weight_is(v1) || Weight_isPct(v1) ? v1 : typeof v1 === "number" ? v1 : v1 ? 1 : 0;
  }

  private changeNumberOfWarmupSets(expression: SyntaxNode, op: IAssignmentOp): number {
    this.wroteWarmups = true;
    const b = this.bindings;
    const lastCompleted = b.isWarmupCompleted.lastIndexOf(1);
    const wanted = Math.round(MathUtils_applyOp(b.numberOfWarmupSets, this.evaluateToNumber(expression), op));
    const count = Math.max(wanted, lastCompleted + 1, 0);
    const old = b.warmupWeights.length;
    b.warmupWeights = b.warmupWeights.slice(0, count);
    b.warmupReps = b.warmupReps.slice(0, count);
    b.warmupTimers = b.warmupTimers.slice(0, count);
    b.completedWarmupWeights = b.completedWarmupWeights.slice(0, count);
    b.completedWarmupReps = b.completedWarmupReps.slice(0, count);
    b.isWarmupCompleted = b.isWarmupCompleted.slice(0, count);
    for (let i = old; i < count; i += 1) {
      b.warmupWeights[i] = b.warmupWeights[old - 1] ?? Weight_build(0, this.unit);
      b.warmupReps[i] = b.warmupReps[old - 1] ?? DEFAULT_WARMUP_REPS;
      b.warmupTimers[i] = b.warmupTimers[old - 1];
      b.completedWarmupWeights[i] = undefined;
      b.completedWarmupReps[i] = undefined;
      b.isWarmupCompleted[i] = 0;
    }
    b.numberOfWarmupSets = count;
    return count;
  }

  private changeWarmupBinding(
    key: "warmupWeights" | "warmupReps" | "warmupTimers",
    expression: SyntaxNode,
    indexExprs: SyntaxNode[],
    op: IAssignmentOp
  ): number | IWeight | IPercentage {
    this.wroteWarmups = true;
    const indexes = indexExprs.map((ie) => getChildren(ie)[0]);
    if (indexes.length > 1) {
      this.error(`${key} can only have 1 value inside []`, expression, {
        type: "tooManyIndexes",
        data: { key, max: 1 },
      });
    }
    const [setIndex] = this.normalizeTarget(this.calculateIndexValues(indexes), 1);
    const b = this.bindings;
    let value: number | IWeight | IPercentage = 0;
    for (let i = 0; i < b.numberOfWarmupSets; i += 1) {
      if (b.isWarmupCompleted[i] || (setIndex !== "*" && setIndex !== i + 1)) {
        continue;
      }
      if (key === "warmupWeights") {
        const evaluated = this.evaluateToNumberOrWeightOrPercentage(expression);
        const newValue = Weight_applyOp(b.rm1, b.warmupWeights[i] ?? Weight_build(0, this.unit), evaluated, op);
        value = Weight_convertToWeight(b.rm1, newValue, this.unit);
        b.warmupWeights[i] = value;
      } else {
        value = Math.max(0, MathUtils_applyOp(b[key][i] ?? 0, this.evaluateToNumber(expression), op));
        b[key][i] = key === "warmupReps" ? Math.round(value) : value;
      }
    }
    return value;
  }

  private changeStatus(expression: SyntaxNode): number {
    const value = SetStatus_clampValue(this.evaluateToNumber(expression));
    this.bindings.status = value;
    return value;
  }

  private changeNumberOfSets(expression: SyntaxNode, op: IAssignmentOp): number | IWeight | IPercentage {
    const oldNumberOfSets = this.bindings.weights.length;
    const evaluatedValue = MathUtils_applyOp(this.bindings.numberOfSets, this.evaluateToNumber(expression), op);

    this.bindings.weights = this.bindings.weights.slice(0, evaluatedValue);
    this.bindings.originalWeights = this.bindings.originalWeights.slice(0, evaluatedValue);
    this.bindings.reps = this.bindings.reps.slice(0, evaluatedValue);
    this.bindings.minReps = this.bindings.minReps.slice(0, evaluatedValue);
    this.bindings.RPE = this.bindings.RPE.slice(0, evaluatedValue);
    this.bindings.w = this.bindings.weights.slice(0, evaluatedValue);
    this.bindings.r = this.bindings.reps.slice(0, evaluatedValue);
    this.bindings.mr = this.bindings.minReps.slice(0, evaluatedValue);
    this.bindings.timers = this.bindings.timers.slice(0, evaluatedValue);
    this.bindings.setTime = this.bindings.setTime.slice(0, evaluatedValue);
    this.bindings.amraps = this.bindings.amraps.slice(0, evaluatedValue);
    this.bindings.logrpes = this.bindings.logrpes.slice(0, evaluatedValue);
    this.bindings.askweights = this.bindings.askweights.slice(0, evaluatedValue);
    this.bindings.completedReps = this.bindings.completedReps.slice(0, evaluatedValue);
    this.bindings.completedRepsLeft = this.bindings.completedRepsLeft.slice(0, evaluatedValue);
    this.bindings.cr = this.bindings.cr.slice(0, evaluatedValue);
    this.bindings.cw = this.bindings.cw.slice(0, evaluatedValue);
    this.bindings.completedWeights = this.bindings.completedWeights.slice(0, evaluatedValue);
    this.bindings.completedRPE = this.bindings.completedRPE.slice(0, evaluatedValue);
    this.bindings.isCompleted = this.bindings.isCompleted.slice(0, evaluatedValue);

    const ns = oldNumberOfSets - 1;
    for (let i = 0; i < evaluatedValue; i += 1) {
      if (i > ns) {
        this.bindings.weights[i] = Weight_build(
          this.bindings.weights[ns]?.value ?? 0,
          this.bindings.weights[ns]?.unit || "lb"
        );
        this.bindings.originalWeights[i] = Weight_buildAny(
          this.bindings.originalWeights[ns]?.value ?? 0,
          this.bindings.originalWeights[ns]?.unit || "lb"
        );
        this.bindings.reps[i] = this.bindings.reps[ns] ?? 0;
        this.bindings.timers[i] = this.bindings.timers[ns];
        this.bindings.setTime[i] = this.bindings.setTime[ns];
        this.bindings.amraps[i] = this.bindings.amraps[ns];
        this.bindings.logrpes[i] = this.bindings.logrpes[ns];
        this.bindings.askweights[i] = this.bindings.askweights[ns];
        this.bindings.minReps[i] = this.bindings.minReps[ns];
        this.bindings.RPE[i] = this.bindings.RPE[ns];
        this.bindings.w[i] = this.bindings.weights[i];
        this.bindings.r[i] = this.bindings.reps[i];
        this.bindings.mr[i] = this.bindings.minReps[i];
        this.bindings.completedReps[i] = undefined;
        this.bindings.completedRepsLeft[i] = undefined;
        this.bindings.completedWeights[i] = undefined;
        this.bindings.completedRPE[i] = undefined;
        this.bindings.cr[i] = undefined;
        this.bindings.cw[i] = undefined;
        this.bindings.isCompleted[i] = 0;
      }
    }

    this.bindings.numberOfSets = evaluatedValue;
    this.bindings.ns = evaluatedValue;

    return evaluatedValue;
  }

  private changeBinding(
    key: "reps" | "weights" | "RPE" | "minReps" | "timers" | "setTime" | "logrpes" | "amraps" | "askweights",
    expression: SyntaxNode,
    indexExprs: SyntaxNode[],
    op: IAssignmentOp
  ): number | IWeight | IPercentage {
    const indexes = indexExprs.map((ie) => getChildren(ie)[0]);
    const maxTargetLength = 1;
    if (indexes.length > maxTargetLength) {
      this.error(`${key} can only have 1 value inside []`, expression, {
        type: "tooManyIndexes",
        data: { key, max: 1 },
      });
    }
    const indexValues = this.calculateIndexValues(indexes);
    const normalizedIndexValues = this.normalizeTarget(indexValues, maxTargetLength);
    const [setIndex] = normalizedIndexValues;
    let value: number | IWeight | IPercentage = 0;
    if (key === "weights") {
      for (let i = 0; i < this.bindings.weights.length; i += 1) {
        if (!this.bindings.isCompleted[i] && (setIndex === "*" || setIndex === i + 1)) {
          const evalutedValue = this.evaluateToNumberOrWeightOrPercentage(expression);
          const newValue = Weight_applyOp(
            this.bindings.rm1,
            this.bindings.weights[i] ?? Weight_build(0, this.unit),
            evalutedValue,
            op
          );
          value = Weight_convertToWeight(this.bindings.rm1, newValue, this.unit);
          this.bindings.originalWeights[i] = value;
          const roundWeight = this.fns.roundWeight;
          if (roundWeight == null) {
            assert("roundWeight");
          }
          this.bindings.weights[i] = roundWeight([value], this.fnContext, this.bindings);
        }
      }
    } else {
      for (let i = 0; i < this.bindings[key].length; i += 1) {
        const isWritable = LiftoscriptSetWrites_canWrite(
          key,
          !!this.bindings.isCompleted[i],
          i + 1,
          this.bindings.setIndex
        );
        if (isWritable && (setIndex === "*" || setIndex === i + 1)) {
          const evaluatedValue = this.evaluateToNumber(expression);
          value = MathUtils_applyOp(this.bindings[key][i] ?? 0, evaluatedValue, op);
          if (key === "RPE") {
            value = MathUtils_round(MathUtils_clamp(value, 0, 10), 0.5);
          }
          if (key === "amraps" || key === "logrpes" || key === "askweights") {
            value = Math.round(MathUtils_clamp(value, 0, 1));
          }
          this.bindings[key][i] = value;
        }
      }
    }
    return value;
  }

  private recordVariableUpdate(
    key:
      | "reps"
      | "weights"
      | "timers"
      | "setTime"
      | "RPE"
      | "minReps"
      | "setVariationIndex"
      | "exerciseVariationIndex"
      | "descriptionIndex"
      | "numberOfSets"
      | "logrpes"
      | "amraps"
      | "askweights",
    expression: SyntaxNode,
    indexExprs: SyntaxNode[],
    op: IAssignmentOp
  ): number | IWeight | IPercentage {
    const indexes = indexExprs.map((ie) => getChildren(ie)[0]);
    const maxTargetLength =
      key === "setVariationIndex" || key === "exerciseVariationIndex" || key === "descriptionIndex"
        ? 2
        : key === "numberOfSets"
          ? 3
          : 4;
    if (key === "setVariationIndex") {
      if (indexes.length > maxTargetLength) {
        this.error(`setVariationIndex can only have 2 values inside [*:*]`, expression, {
          type: "tooManyIndexes",
          data: { key, max: 2 },
        });
      }
    } else if (key === "exerciseVariationIndex") {
      if (indexes.length > maxTargetLength) {
        this.error(`exerciseVariationIndex can only have 2 values inside [*:*]`, expression, {
          type: "tooManyIndexes",
          data: { key, max: 2 },
        });
      }
    } else if (key === "descriptionIndex") {
      if (indexes.length > maxTargetLength) {
        this.error(`descriptionIndex can only have 2 values inside [*:*]`, expression, {
          type: "tooManyIndexes",
          data: { key, max: 2 },
        });
      }
    } else if (key === "numberOfSets") {
      if (indexes.length > maxTargetLength) {
        this.error(`numberOfSets can only have 3 values inside [*:*:*]`, expression, {
          type: "tooManyIndexes",
          data: { key, max: 3 },
        });
      }
    } else if (indexes.length > maxTargetLength) {
      this.error(`${key} can only have 4 values inside [*:*:*:*]`, expression, {
        type: "tooManyIndexes",
        data: { key, max: 4 },
      });
    }
    const indexValues = this.calculateIndexValues(indexes);
    const normalizedIndexValues = this.normalizeTarget(indexValues, maxTargetLength);
    let result: number | IWeight | IPercentage;
    if (key === "weights") {
      result = this.evaluateToNumberOrWeightOrPercentage(expression);
      this.updates.push({ type: key, value: { value: result, op, target: normalizedIndexValues } });
    } else {
      result = this.evaluateToNumber(expression);
      this.updates.push({ type: key, value: { value: result, op, target: normalizedIndexValues } });
      if (key === "setVariationIndex") {
        const [week, day] = normalizedIndexValues;
        if ((week === "*" || week === this.bindings.week) && (day === "*" || day === this.bindings.day)) {
          this.bindings.setVariationIndex = result;
        }
      } else if (key === "exerciseVariationIndex") {
        const [week, day] = normalizedIndexValues;
        if ((week === "*" || week === this.bindings.week) && (day === "*" || day === this.bindings.day)) {
          this.bindings.exerciseVariationIndex = result;
        }
      } else if (key === "descriptionIndex") {
        const [week, day] = normalizedIndexValues;
        if ((week === "*" || week === this.bindings.week) && (day === "*" || day === this.bindings.day)) {
          this.bindings.descriptionIndex = result;
        }
      } else if (key === "numberOfSets") {
        const [week, day, setVariationIndex] = normalizedIndexValues;
        if (
          (week === "*" || week === this.bindings.week) &&
          (day === "*" || day === this.bindings.day) &&
          (setVariationIndex === "*" || setVariationIndex === this.bindings.setVariationIndex)
        ) {
          this.bindings.numberOfSets = result;
          this.bindings.ns = result;
        }
      }
    }

    return result;
  }

  private calculateIndexValues(indexes: SyntaxNode[]): (number | "*")[] {
    return CollectionUtils_compact(indexes).map((ie) => {
      if (ie.type.name === NodeName.Wildcard) {
        return "*" as const;
      } else {
        const v = this.rejectNonNumeric(this.evaluate(ie), ie, "an index");
        const v1 = Array.isArray(v) ? v[0] : v;
        return Weight_is(v1) ? v1.value : typeof v1 === "number" ? v1 : v1 ? 1 : 0;
      }
    });
  }

  private normalizeTarget(target: (number | "*")[], length: number): (number | "*")[] {
    const newTarget = [...target];
    for (let i = 0; i < length - target.length; i += 1) {
      newTarget.unshift("*");
    }
    return newTarget;
  }

  private toNumber(
    value: number | boolean | IWeight | IPercentage | (IWeight | IPercentage | number | undefined)[]
  ): number {
    if (typeof value === "number") {
      return value;
    } else if (typeof value === "boolean") {
      return 0;
    } else if (Weight_is(value)) {
      return value.value;
    } else if (Weight_isPct(value)) {
      return value.value;
    } else if (Array.isArray(value)) {
      return this.toNumber(value[0] ?? 0);
    } else {
      return 0;
    }
  }

  private compareText(op: string, left: ILiftoscriptValue, right: ILiftoscriptValue, node: SyntaxNode): boolean {
    if (op === "&&") {
      return !!left && !!right;
    } else if (op === "||") {
      return !!left || !!right;
    } else if (op === "==" || op === "!=") {
      const isEqual = typeof left === "string" && typeof right === "string" && left === right;
      return op === "==" ? isEqual : !isEqual;
    } else if (op === ">" || op === "<" || op === ">=" || op === "<=") {
      if (typeof left !== "string" || typeof right !== "string") {
        this.error(`Can't compare text with '${op}' to something that isn't text`, node, {
          type: "stringComparedToNonString",
          data: { op },
        });
      }
      return op === ">" ? left > right : op === "<" ? left < right : op === ">=" ? left >= right : left <= right;
    } else {
      this.error(`Unknown operator ${op}`, node, { type: "unknownOperator", data: { op } });
    }
  }

  private compareClimbingGrades(
    op: string,
    left: ILiftoscriptValue | ILiftoscriptGap,
    right: ILiftoscriptValue | ILiftoscriptGap,
    node: SyntaxNode
  ): boolean {
    if (!(left instanceof ClimbingGrade) || !(right instanceof ClimbingGrade)) {
      this.error(`Climbing grades can only be compared with other climbing grades`, node, {
        type: "invalidClimbingGradeOperation",
      });
    }
    if (left.scale !== right.scale) {
      this.error(`Can't compare ${left.text} with ${right.text}, they use different grade scales`, node, {
        type: "invalidClimbingGradeOperation",
      });
    }
    return Ordinal_compare(op as IOrdinalOp, left, right);
  }

  private gapBinary(
    operator: SyntaxNode,
    left: ILiftoscriptValue | ILiftoscriptGap,
    right: ILiftoscriptValue | ILiftoscriptGap
  ): boolean | ILiftoscriptGap {
    const op = this.getValue(operator);
    if (op === "&&") {
      return !!left && !!right;
    } else if (op === "||") {
      return !!left || !!right;
    } else if (operator.type.name === NodeName.Cmp) {
      return false;
    }
    return undefined;
  }

  private countLoopStep(node: SyntaxNode): void {
    const budget = this.environment.loopStepBudget;
    if (budget == null) {
      return;
    }
    this.loopSteps += 1;
    if (this.loopSteps > budget) {
      this.error(`This script runs too many loop steps`, node, { type: "loopStepBudget", data: { budget } });
    }
  }

  private readBinding(name: string): ILiftoscriptValue | ILiftoscriptGap {
    const bindings: Readonly<Record<string, ILiftoscriptValue | undefined>> = this.allBindings;
    return Object.prototype.hasOwnProperty.call(bindings, name) ? bindings[name] : undefined;
  }

  private operate(
    op: string,
    rawLeft: ILiftoscriptValue | ILiftoscriptGap,
    rawRight: ILiftoscriptValue | ILiftoscriptGap,
    node: SyntaxNode
  ): ILiftoscriptVarValue | ILiftoscriptGap {
    if (this.isDashboard && (rawLeft === undefined || rawRight === undefined)) {
      return undefined;
    }
    const left = rawLeft ?? 0;
    const right = rawRight ?? 0;
    if (Array.isArray(left) || Array.isArray(right)) {
      this.error(`You cannot apply ${op} to arrays`, node, { type: "operatorOnArray", data: { op } });
    }
    if (typeof left === "string" || typeof right === "string") {
      if (op !== "+") {
        this.error(`Can't apply '${op}' to text`, node, { type: "stringOperator", data: { op } });
      }
      return LiftoscriptPrint_formatValue(left) + LiftoscriptPrint_formatValue(right);
    }
    if (typeof left === "boolean" || typeof right === "boolean") {
      this.error(`Unknown operator ${op}`, node, { type: "unknownOperator", data: { op } });
    }
    if (op === "+") {
      return this.add(left, right);
    } else if (op === "-") {
      return this.subtract(left, right);
    } else if (op === "*") {
      return this.multiply(left, right);
    } else if (op === "/") {
      return this.divide(left, right);
    } else if (op === "%") {
      return this.modulo(left, right);
    } else {
      this.error(`Unknown operator ${op} between ${left} and ${right}`, node, {
        type: "unknownOperator",
        data: { op },
      });
    }
  }

  public evaluate(expr: SyntaxNode): ILiftoscriptValue | ILiftoscriptGap {
    if (expr.type.name === NodeName.Program || expr.type.name === NodeName.BlockExpression) {
      let result: ILiftoscriptValue | ILiftoscriptGap = 0;
      for (const child of getChildren(expr)) {
        if (!child.type.isSkipped) {
          result = this.evaluate(child);
        }
      }
      return result;
    } else if (expr.type.name === NodeName.BinaryExpression) {
      const [left, operator, right] = getChildren(expr);
      const rawLeft = this.evaluate(left);
      const rawRight = this.evaluate(right);
      if (this.isDashboard && (rawLeft === undefined || rawRight === undefined)) {
        return this.gapBinary(operator, rawLeft, rawRight);
      }
      const evalLeft = rawLeft ?? 0;
      const evalRight = rawRight ?? 0;
      const op = this.getValue(operator);
      if (typeof evalLeft === "string" || typeof evalRight === "string") {
        return operator.type.name === NodeName.Plus || operator.type.name === NodeName.Times
          ? this.operate(op, evalLeft, evalRight, operator)
          : this.compareText(op, evalLeft, evalRight, operator);
      } else if (typeof evalLeft === "boolean" || typeof evalRight === "boolean") {
        if (op === "&&") {
          return evalLeft && evalRight;
        } else if (op === "||") {
          return evalLeft || evalRight;
        } else {
          this.error(`Unknown operator ${op}`, operator, { type: "unknownOperator", data: { op } });
        }
      } else {
        if (evalLeft instanceof ClimbingGrade || evalRight instanceof ClimbingGrade) {
          if (operator.type.name !== NodeName.Cmp) {
            this.error(`Climbing grades can't be used with '${op}'`, operator, {
              type: "invalidClimbingGradeOperation",
            });
          }
          return this.compareClimbingGrades(op, evalLeft, evalRight, operator);
        }
        if (op === ">") {
          return comparing(evalLeft, evalRight, op, this.isDashboard);
        } else if (op === "<") {
          return comparing(evalLeft, evalRight, op, this.isDashboard);
        } else if (op === ">=") {
          return comparing(evalLeft, evalRight, op, this.isDashboard);
        } else if (op === "<=") {
          return comparing(evalLeft, evalRight, op, this.isDashboard);
        } else if (op === "==") {
          return comparing(evalLeft, evalRight, op, this.isDashboard);
        } else if (op === "!=") {
          return comparing(evalLeft, evalRight, op, this.isDashboard);
        } else {
          return this.operate(op, evalLeft, evalRight, operator);
        }
      }
    } else if (expr.type.name === NodeName.NumberExpression) {
      const numberNode = expr.getChild(NodeName.Number);
      if (numberNode == null) {
        assert(NodeName.NumberExpression);
      }
      const value = parseFloat(this.getValue(numberNode));
      const plusNode = expr.getChild(NodeName.Plus);
      const sign = plusNode ? this.getValue(plusNode) : undefined;
      return sign === "-" ? -value : value;
    } else if (expr.type.name === NodeName.Percentage) {
      const value = MathUtils_roundFloat(parseFloat(this.getValue(expr)), 2);
      return Weight_buildPct(value);
    } else if (expr.type.name === NodeName.String) {
      return LiftoscriptEvaluator.getValueRaw(this.script, expr).slice(1, -1);
    } else if (expr.type.name === NodeName.Ternary) {
      const [condition, then, or] = getChildren(expr);
      return this.evaluate(condition) ? this.evaluate(then) : this.evaluate(or);
    } else if (expr.type.name === NodeName.ForExpression) {
      const variableNode = expr.getChild(NodeName.Variable);
      const forInExpression = expr.getChild(NodeName.ForInExpression);
      const blockNode = expr.getChild(NodeName.BlockExpression);
      if (variableNode == null) {
        assert(NodeName.ForExpression);
      }
      if (forInExpression == null) {
        assert(NodeName.ForInExpression);
      }
      if (blockNode == null) {
        assert(NodeName.BlockExpression);
      }
      const forIn = this.evaluate(forInExpression);
      if (!Array.isArray(forIn)) {
        this.error(`for in expression should return an array`, forInExpression, { type: "forInNotArray" });
      }
      const varKey = this.getValue(variableNode).replace("var.", "");
      for (let i = 1; i <= forIn.length; i += 1) {
        this.countLoopStep(expr);
        this.vars[varKey] = i;
        this.evaluate(blockNode);
      }
      return forIn.length;
    } else if (expr.type.name === NodeName.IfExpression) {
      const parenthesisNodes = expr.getChildren(NodeName.ParenthesisExpression);
      const blockNodes = expr.getChildren(NodeName.BlockExpression);
      while (parenthesisNodes.length > 0) {
        const parenthesisNode = parenthesisNodes.shift()!;
        const blockNode = blockNodes.shift()!;
        const condition = this.evaluate(parenthesisNode);
        if (condition) {
          return this.evaluate(blockNode);
        }
      }
      const lastBlock = blockNodes.shift();
      if (lastBlock != null) {
        return this.evaluate(lastBlock);
      } else {
        return 0;
      }
    } else if (expr.type.name === NodeName.ParenthesisExpression) {
      const [node] = getChildren(expr);
      if (node == null) {
        assert(NodeName.ParenthesisExpression);
      }
      return this.evaluate(node);
    } else if (expr.type.name === NodeName.StateVariableIndex) {
      const [expression] = getChildren(expr);
      return this.evaluate(expression);
    } else if (expr.type.name === NodeName.AssignmentExpression) {
      const [variableNode, expression] = getChildren(expr);
      if (
        variableNode == null ||
        (variableNode.type.name !== NodeName.StateVariable &&
          variableNode.type.name !== NodeName.VariableExpression &&
          variableNode.type.name !== NodeName.Variable) ||
        expression == null
      ) {
        assert(NodeName.AssignmentExpression);
      }
      if (variableNode.type.name === NodeName.VariableExpression) {
        const nameNode = variableNode.getChild(NodeName.Keyword);
        if (nameNode == null) {
          this.error(`Missing variable name`, variableNode, { type: "missingVariableName" });
        }
        const indexExprs = variableNode.getChildren(NodeName.VariableIndex);
        const variable = this.getValue(nameNode);
        if (variable === "rm1") {
          if (indexExprs.length > 0) {
            this.error(`rm1 is not an array`, expr, { type: "notAnArray", data: { name: "rm1" } });
          }
          const evaluatedValue = this.rejectNonNumeric(this.evaluate(expression), expression, "rm1");
          let value = Array.isArray(evaluatedValue) ? evaluatedValue[0] : evaluatedValue;
          value = value ?? 0;
          value = value === true ? 1 : value === false ? 0 : value;
          value = Weight_convertToWeight(this.bindings.rm1, value, this.unit);
          this.bindings.rm1 = value;
          return value;
        } else if (
          this.mode === "planner" &&
          (variable === "reps" ||
            variable === "weights" ||
            variable === "RPE" ||
            variable === "minReps" ||
            variable === "timers" ||
            variable === "setTime" ||
            variable === "logrpes" ||
            variable === "amraps" ||
            variable === "askweights" ||
            variable === "setVariationIndex" ||
            variable === "exerciseVariationIndex" ||
            variable === "descriptionIndex" ||
            variable === "numberOfSets")
        ) {
          return this.recordVariableUpdate(variable, expression, indexExprs, "=");
        } else if (this.mode === "update" && variable === "numberOfSets") {
          return this.changeNumberOfSets(expression, "=");
        } else if (this.mode === "update" && variable === "status") {
          return this.changeStatus(expression);
        } else if (this.mode === "update" && variable === "numberOfWarmupSets") {
          return this.changeNumberOfWarmupSets(expression, "=");
        } else if (
          this.mode === "update" &&
          (variable === "warmupWeights" || variable === "warmupReps" || variable === "warmupTimers")
        ) {
          return this.changeWarmupBinding(variable, expression, indexExprs, "=");
        } else if (
          this.mode === "update" &&
          (variable === "reps" ||
            variable === "weights" ||
            variable === "RPE" ||
            variable === "amraps" ||
            variable === "logrpes" ||
            variable === "askweights" ||
            variable === "minReps" ||
            variable === "timers" ||
            variable === "setTime")
        ) {
          return this.changeBinding(variable, expression, indexExprs, "=");
        } else {
          this.error(`Unknown variable '${variable}'`, variableNode, {
            type: "unknownVariable",
            data: { name: variable },
          });
        }
      } else if (variableNode.type.name === NodeName.Variable) {
        const varKey = this.getValue(variableNode).replace("var.", "");
        const value = this.evaluate(expression);
        if (value === undefined && this.isDashboard) {
          this.vars[varKey] = undefined;
        } else if (
          Weight_is(value) ||
          Weight_isPct(value) ||
          typeof value === "number" ||
          typeof value === "string" ||
          value instanceof ClimbingGrade
        ) {
          this.vars[varKey] = value;
        } else {
          this.vars[varKey] = value ? 1 : 0;
        }
        return this.vars[varKey];
      } else {
        const indexNode = variableNode.getChild(NodeName.StateVariableIndex);
        const stateKeyNode = variableNode.getChild(NodeName.Keyword);
        if (stateKeyNode != null) {
          const stateKey = this.getValue(stateKeyNode);
          let state: IProgramState | undefined;
          if (indexNode == null) {
            if (stateKey in this.state) {
              state = this.state;
            } else {
              this.error(`There's no state variable '${stateKey}'`, variableNode, {
                type: "unknownStateVariable",
                data: { stateKey },
              });
            }
          } else {
            const indexEval = this.rejectNonNumeric(this.evaluate(indexNode), indexNode, "an index");
            const index = this.toNumber(indexEval ?? 0);
            state = this.otherStates[index];
          }
          const value = this.rejectString(this.evaluate(expression), expression, `state.${stateKey}`);
          if (value === undefined && this.isDashboard) {
            return undefined;
          }
          if (state != null) {
            if (value instanceof ClimbingGrade) {
              state[stateKey] = value.toData();
            } else if (Weight_is(value) || Weight_isPct(value) || typeof value === "number") {
              state[stateKey] = value;
            } else {
              state[stateKey] = value ? 1 : 0;
            }
          }
          return value;
        } else {
          return 0;
        }
      }
    } else if (expr.type.name === NodeName.IncAssignmentExpression) {
      const [stateVar, incAssignmentExpr, expression] = getChildren(expr);
      if (
        stateVar == null ||
        (stateVar.type.name !== NodeName.StateVariable &&
          stateVar.type.name !== NodeName.VariableExpression &&
          stateVar.type.name !== NodeName.Variable) ||
        expression == null ||
        incAssignmentExpr == null
      ) {
        assert(NodeName.IncAssignmentExpression);
      }
      if (stateVar.type.name === NodeName.VariableExpression) {
        const nameNode = stateVar.getChild(NodeName.Keyword);
        if (nameNode == null) {
          this.error(`Missing variable name`, stateVar, { type: "missingVariableName" });
        }
        const indexExprs = stateVar.getChildren(NodeName.VariableIndex);
        const variable = this.getValue(nameNode);
        if (variable === "rm1") {
          if (indexExprs.length > 0) {
            this.error(`rm1 is not an array`, expr, { type: "notAnArray", data: { name: "rm1" } });
          }
          const evaluatedValue = this.rejectNonNumeric(this.evaluate(expression), expression, "rm1");
          let value = Array.isArray(evaluatedValue) ? evaluatedValue[0] : evaluatedValue;
          value = value ?? 0;
          value = value === true ? 1 : value === false ? 0 : value;

          const op = this.getValue(incAssignmentExpr);
          if (op === "+=") {
            this.bindings.rm1 = Weight_convertToWeight(
              this.bindings.rm1,
              this.add(this.bindings.rm1, value),
              this.unit
            );
          } else if (op === "-=") {
            this.bindings.rm1 = Weight_convertToWeight(
              this.bindings.rm1,
              this.subtract(this.bindings.rm1, value),
              this.unit
            );
          } else if (op === "*=") {
            this.bindings.rm1 = Weight_convertToWeight(
              this.bindings.rm1,
              this.multiply(this.bindings.rm1, value),
              this.unit
            );
          } else if (op === "/=") {
            this.bindings.rm1 = Weight_convertToWeight(
              this.bindings.rm1,
              this.divide(this.bindings.rm1, value),
              this.unit
            );
          } else {
            this.error(`Unknown operator ${op} after ${variable}`, incAssignmentExpr, {
              type: "unknownAssignmentOperator",
              data: { op, variable },
            });
          }
          return this.bindings.rm1;
        } else if (
          this.mode === "planner" &&
          (variable === "reps" ||
            variable === "weights" ||
            variable === "RPE" ||
            variable === "minReps" ||
            variable === "timers" ||
            variable === "setTime" ||
            variable === "setVariationIndex" ||
            variable === "exerciseVariationIndex" ||
            variable === "descriptionIndex" ||
            variable === "numberOfSets")
        ) {
          const op = this.getValue(incAssignmentExpr);
          if (op !== "=" && op !== "+=" && op !== "-=" && op !== "*=" && op !== "/=") {
            this.error(`Unknown operator ${op} after ${variable}`, incAssignmentExpr, {
              type: "unknownAssignmentOperator",
              data: { op, variable },
            });
          }
          return this.recordVariableUpdate(variable, expression, indexExprs, op);
        } else if (this.mode === "update" && variable === "numberOfSets") {
          const op = this.getValue(incAssignmentExpr);
          if (op !== "=" && op !== "+=" && op !== "-=" && op !== "*=" && op !== "/=") {
            this.error(`Unknown operator ${op} after ${variable}`, incAssignmentExpr, {
              type: "unknownAssignmentOperator",
              data: { op, variable },
            });
          }
          return this.changeNumberOfSets(expression, op);
        } else if (
          this.mode === "update" &&
          (variable === "numberOfWarmupSets" ||
            variable === "warmupWeights" ||
            variable === "warmupReps" ||
            variable === "warmupTimers")
        ) {
          const op = this.getValue(incAssignmentExpr);
          if (op !== "=" && op !== "+=" && op !== "-=" && op !== "*=" && op !== "/=") {
            this.error(`Unknown operator ${op} after ${variable}`, incAssignmentExpr, {
              type: "unknownAssignmentOperator",
              data: { op, variable },
            });
          }
          return variable === "numberOfWarmupSets"
            ? this.changeNumberOfWarmupSets(expression, op)
            : this.changeWarmupBinding(variable, expression, indexExprs, op);
        } else if (
          this.mode === "update" &&
          (variable === "reps" ||
            variable === "weights" ||
            variable === "RPE" ||
            variable === "minReps" ||
            variable === "timers" ||
            variable === "setTime")
        ) {
          const op = this.getValue(incAssignmentExpr);
          if (op !== "=" && op !== "+=" && op !== "-=" && op !== "*=" && op !== "/=") {
            this.error(`Unknown operator ${op} after ${variable}`, incAssignmentExpr, {
              type: "unknownAssignmentOperator",
              data: { op, variable },
            });
          }
          return this.changeBinding(variable, expression, indexExprs, op);
        } else {
          this.error(`Unknown variable '${variable}'`, stateVar, {
            type: "unknownVariable",
            data: { name: variable },
          });
        }
      } else if (stateVar.type.name === NodeName.Variable) {
        const varKey = this.getValue(stateVar).replace("var.", "");
        let value = this.evaluate(expression);
        if (value === undefined && this.isDashboard) {
          value = undefined;
        } else if (
          !(
            Weight_is(value) ||
            Weight_isPct(value) ||
            typeof value === "number" ||
            typeof value === "string" ||
            value instanceof ClimbingGrade
          )
        ) {
          value = value ? 1 : 0;
        }
        const op = this.getValue(incAssignmentExpr);
        if (op !== "+=" && op !== "-=" && op !== "*=" && op !== "/=") {
          this.error(`Unknown operator ${op} after ${varKey}`, incAssignmentExpr, {
            type: "unknownAssignmentOperator",
            data: { op, variable: varKey },
          });
        }
        this.vars[varKey] = this.operate(op.slice(0, 1), this.vars[varKey], value, incAssignmentExpr);
        return this.vars[varKey];
      } else {
        const indexNode = stateVar.getChild(NodeName.StateVariableIndex);
        const stateKeyNode = stateVar.getChild(NodeName.Keyword);
        if (stateKeyNode != null) {
          const stateKey = this.getValue(stateKeyNode);
          let state: IProgramState | undefined;
          if (indexNode == null) {
            if (stateKey in this.state) {
              state = this.state;
            } else {
              this.error(`There's no state variable '${stateKey}'`, stateVar, {
                type: "unknownStateVariable",
                data: { stateKey },
              });
            }
          } else {
            const indexEval = this.rejectNonNumeric(this.evaluate(indexNode), indexNode, "an index");
            const index = this.toNumber(indexEval ?? 0);
            state = this.otherStates[index];
          }

          let value = this.rejectString(this.evaluate(expression), expression, `state.${stateKey}`);
          if (value === undefined && this.isDashboard) {
            const stored = state?.[stateKey];
            return stored == null ? undefined : LiftoscriptEvaluator.fromStoredState(stored);
          }
          if (state != null) {
            if (
              !(Weight_is(value) || Weight_isPct(value) || typeof value === "number" || value instanceof ClimbingGrade)
            ) {
              value = value ? 1 : 0;
            }
            const op = this.getValue(incAssignmentExpr);
            const currentValue = LiftoscriptEvaluator.fromStoredState(state[stateKey] ?? 0);
            if (op === "+=") {
              state[stateKey] = this.add(currentValue, value);
            } else if (op === "-=") {
              state[stateKey] = this.subtract(currentValue, value);
            } else if (op === "*=") {
              state[stateKey] = this.multiply(currentValue, value);
            } else if (op === "/=") {
              state[stateKey] = this.divide(currentValue, value);
            } else {
              this.error(`Unknown operator ${op} after state.${stateKey}`, incAssignmentExpr, {
                type: "unknownAssignmentOperator",
                data: { op, variable: `state.${stateKey}` },
              });
            }
            return state[stateKey];
          } else {
            return value;
          }
        } else {
          return 0;
        }
      }
    } else if (expr.type.name === NodeName.BuiltinFunctionExpression) {
      const fns = this.fns;
      const [keyword, ...args] = getChildren(expr);
      if (keyword == null || keyword.type.name !== NodeName.Keyword) {
        assert(NodeName.BuiltinFunctionExpression);
      }
      const name = this.getValue(keyword);
      if (LiftoscriptFns_isFnName(name) && fns[name] != null) {
        const argValues = args.map((a, index) => {
          const value = this.evaluate(a);
          if (value === undefined && this.isDashboard) {
            return value;
          }
          this.validateFnArg(name, index, a, value);
          return value;
        });
        if (this.isDashboard && !liftoscriptGapAwareFnNames.has(name) && argValues.some((a) => a === undefined)) {
          return undefined;
        }
        const fn = fns[name];
        if (!this.isDashboard) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          return (fn as any)(argValues, this.fnContext, this.allBindings);
        }
        try {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          return (fn as any)(argValues, this.fnContext, this.allBindings);
        } catch (e) {
          if (e instanceof LiftoscriptSyntaxError) {
            throw e;
          }
          const message = e instanceof Error ? e.message : String(e);
          this.error(message, expr, { type: "fnRuntimeError", data: { fn: name } });
        }
      } else {
        this.error(`Unknown function '${name}'`, keyword, { type: "unknownFunction", data: { name } });
      }
    } else if (expr.type.name === NodeName.UnaryExpression) {
      const [, expression] = getChildren(expr);
      if (expression == null) {
        assert(NodeName.UnaryExpression);
      }
      const evaluated = this.evaluate(expression);
      return !evaluated;
    } else if (expr.type.name === NodeName.ClimbingGradeLiteral) {
      const text = this.getValue(expr);
      const grade = ClimbingGrade_parse(text);
      if (grade == null) {
        this.error(`Unknown climbing grade '${text}'`, expr, { type: "unknownClimbingGrade", data: { text } });
      }
      return grade;
    } else if (expr.type.name === NodeName.WeightExpression) {
      return this.getWeight(expr) ?? Weight_build(0, this.unit);
    } else if (expr.type.name === NodeName.VariableExpression) {
      const [nameNode, ...indexExprs] = getChildren(expr);
      if (nameNode == null) {
        assert(NodeName.VariableExpression);
      }
      const name = this.getValue(nameNode);
      if (indexExprs.some((e) => e.type.name !== NodeName.VariableIndex)) {
        assert(NodeName.VariableIndex);
      }
      if (indexExprs.length === 0) {
        const value = this.readBinding(name);
        if (Array.isArray(value) && name === "minReps" && !this.isDashboard) {
          return value.map((v, i) => (v as number) ?? this.bindings.reps[i]);
        }
        return value;
      } else if (indexExprs.length === 1) {
        const indexExpr = indexExprs[0];
        const indexNode = getChildren(indexExpr)[0];
        if (indexNode.type.name === NodeName.Wildcard || indexNode.type.name === NodeName.Current) {
          this.error(`Can't use '*' or '_' as an index when reading from variables`, indexNode, {
            type: "wildcardIndexOnRead",
          });
        }
        const indexEval = this.rejectNonNumeric(this.evaluate(indexNode), indexNode, "an index");
        if (indexEval === undefined && this.isDashboard) {
          return undefined;
        }
        let index: number;
        if (Weight_is(indexEval) || Weight_isPct(indexEval)) {
          index = indexEval.value;
        } else if (typeof indexEval === "number") {
          index = indexEval;
        } else {
          index = indexEval ? 1 : 0;
        }
        index -= 1;
        const binding = this.readBinding(name);
        if (!Array.isArray(binding)) {
          this.error(`Variable ${name} should be an array`, nameNode, { type: "notAnArray", data: { name } });
        }
        if (index >= binding.length) {
          this.error(`Out of bounds index ${index + 1} for array ${name}`, nameNode, {
            type: "indexOutOfBounds",
            data: { name, index: index + 1 },
          });
        }
        const value = binding[index];
        if (value == null) {
          if (this.isDashboard) {
            return undefined;
          }
          return name === "minReps" ? (this.bindings.reps[index] ?? 0) : 0;
        }
        return value;
      } else {
        this.error(`Can't use [1:1] syntax when reading from the ${name} variable`, expr, {
          type: "rangeIndexOnRead",
          data: { name },
        });
      }
    } else if (expr.type.name === NodeName.StateVariable) {
      const stateKey = this.getStateKey(expr);
      if (stateKey == null) {
        this.error(`You cannot read from other exercises states, you can only write to them`, expr, {
          type: "otherStateIsWriteOnly",
        });
      }
      if (stateKey in this.state) {
        return LiftoscriptEvaluator.fromStoredState(this.state[stateKey]);
      } else {
        this.error(`There's no state variable '${stateKey}'`, expr, {
          type: "unknownStateVariable",
          data: { stateKey },
        });
      }
    } else if (expr.type.name === NodeName.Variable) {
      const varKey = this.getValue(expr).replace("var.", "");
      if (varKey in this.vars) {
        return this.vars[varKey];
      } else {
        this.error(`There's no variable '${varKey}'`, expr, { type: "unknownVariable", data: { name: varKey } });
      }
    } else if (expr.type.name === NodeName.ForInExpression) {
      const child = getChildren(expr)[0];
      return this.evaluate(child);
    } else {
      this.error(`Unknown node type ${expr.node.type.name}`, expr, {
        type: "unexpectedNode",
        data: { node: expr.node.type.name },
      });
    }
  }

  private add(
    one: IWeight | number | IPercentage | ClimbingGrade,
    two: IWeight | number | IPercentage | ClimbingGrade
  ): IWeight | number | IPercentage {
    return this.operation(this.rm1, one, two, (a, b) => a + b);
  }

  private subtract(
    one: IWeight | number | IPercentage | ClimbingGrade,
    two: IWeight | number | IPercentage | ClimbingGrade
  ): IWeight | number | IPercentage {
    return this.operation(this.rm1, one, two, (a, b) => a - b);
  }

  private multiply(
    one: IWeight | number | IPercentage | ClimbingGrade,
    two: IWeight | number | IPercentage | ClimbingGrade
  ): IWeight | number | IPercentage {
    return this.operation(this.rm1, one, two, (a, b) => a * b);
  }

  // Division/modulo by zero returns 0 instead of NaN - NaN serializes to null in JSON
  // and corrupts storage (fails schema validation on the server)
  private divide(
    one: IWeight | number | IPercentage | ClimbingGrade,
    two: IWeight | number | IPercentage | ClimbingGrade
  ): IWeight | number | IPercentage {
    if (this.isDashboard && Weight_is(one) && Weight_is(two)) {
      const divisor = Weight_convertTo(two, one.unit).value;
      return divisor === 0 ? 0 : one.value / divisor;
    }
    return this.operation(this.rm1, one, two, (a, b) => (b === 0 ? 0 : a / b));
  }

  private modulo(
    one: IWeight | number | IPercentage | ClimbingGrade,
    two: IWeight | number | IPercentage | ClimbingGrade
  ): IWeight | number | IPercentage {
    return this.operation(undefined, one, two, (a, b) => (b === 0 ? 0 : a % b));
  }

  private operation(
    onerm: IWeight | undefined,
    a: IWeight | number | IPercentage | ClimbingGrade,
    b: IWeight | number | IPercentage | ClimbingGrade,
    op: (x: number, y: number) => number
  ): IWeight | number | IPercentage {
    if (a instanceof ClimbingGrade || b instanceof ClimbingGrade) {
      throw new LiftoscriptSyntaxError("Climbing grades can't be used in arithmetic", 0, 0, 0, 0, {
        type: "invalidClimbingGradeOperation",
      });
    }
    try {
      return Weight_op(onerm, a, b, op);
    } catch (error) {
      const e = error as Error;
      throw new LiftoscriptSyntaxError(e.message, 0, 0, 0, 0, { type: "invalidWeightOperation" });
    }
  }
}
