import * as v from "valibot";
import { IEither } from "../../src/utils/types";
import { LineDiff_diff } from "../../src/utils/lineDiff";

const VProgramTextEdits = v.pipe(
  v.array(
    v.object({
      oldText: v.pipe(v.string(), v.minLength(1)),
      newText: v.string(),
      replaceAll: v.optional(v.boolean()),
    })
  ),
  v.minLength(1)
);

export type IProgramTextEdit = v.InferOutput<typeof VProgramTextEdits>[number];

export function ProgramTextEdits_parse(raw: unknown): IEither<IProgramTextEdit[], string> {
  const parsed = v.safeParse(VProgramTextEdits, raw);
  return parsed.success
    ? { success: true, data: parsed.output }
    : {
        success: false,
        error: `'edits' must be a non-empty array like [{"oldText": "Squat / 3x5", "newText": "Squat / 5x5"}]`,
      };
}

function findAll(text: string, search: string): number[] {
  const positions: number[] = [];
  for (let i = text.indexOf(search); i !== -1; i = text.indexOf(search, i + search.length)) {
    positions.push(i);
  }
  return positions;
}

function lineNumberAt(text: string, position: number): number {
  return text.slice(0, position).split("\n").length;
}

// An insertion keeps oldText inside newText, so after a lost reply a repeat would still match and insert twice.
function isAppliedAt(text: string, edit: IProgramTextEdit, position: number): boolean {
  const offset = edit.newText.indexOf(edit.oldText);
  const start = position - offset;
  return offset !== -1 && start >= 0 && text.startsWith(edit.newText, start);
}

function applyEdit(text: string, edit: IProgramTextEdit): IEither<string, string> {
  if (edit.oldText === edit.newText) {
    return { success: false, error: "newText is the same as oldText" };
  }
  const positions = findAll(text, edit.oldText);
  if (positions.length === 0) {
    const maybeApplied =
      edit.newText !== "" && text.includes(edit.newText) ? ", but newText is, so it may be done" : "";
    return {
      success: false,
      error: `oldText is not in the program${maybeApplied}. Read the program again with get_program and copy the text exactly`,
    };
  }
  if (positions.length > 1 && !edit.replaceAll) {
    const lines = positions.map((p) => lineNumberAt(text, p)).join(", ");
    return {
      success: false,
      error: `oldText is in the program ${positions.length} times (lines ${lines}). Add the lines around it until it matches once, or set replaceAll to change every place`,
    };
  }
  const pending = positions.filter((p) => !isAppliedAt(text, edit, p));
  if (pending.length === 0) {
    return { success: false, error: "the program already has newText there, so this edit is done" };
  }
  const result = pending.reduceRight(
    (memo, p) => memo.slice(0, p) + edit.newText + memo.slice(p + edit.oldText.length),
    text
  );
  return { success: true, data: result };
}

export function ProgramTextEdits_apply(text: string, edits: IProgramTextEdit[]): IEither<string, string> {
  let result = text;
  for (let i = 0; i < edits.length; i += 1) {
    const applied = applyEdit(result, edits[i]);
    if (!applied.success) {
      return { success: false, error: `Nothing was saved. edits[${i}]: ${applied.error}` };
    }
    result = applied.data;
  }
  return { success: true, data: result };
}

export function ProgramTextEdits_changedLines(before: string, after: string): string {
  return LineDiff_diff(before, after)
    .filter((op) => op.kind !== "same" && op.text.trim() !== "")
    .map((op) => `${op.kind === "add" ? "+" : "-"} ${op.text}`)
    .join("\n");
}
