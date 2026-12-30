import * as v from "valibot";
import { IEither } from "../../src/utils/types";
import { LineDiff_diff } from "../../src/utils/lineDiff";
import { issuesToMessage } from "./apiv1Common";

const VEditText = v.pipe(
  v.string(),
  v.transform((text) => text.replace(/\r\n/g, "\n"))
);

// Some MCP clients send booleans as strings, and null for a field they don't use.
const VLenientBoolean = v.nullish(
  v.union([
    v.boolean(),
    v.pipe(
      v.picklist(["true", "false"]),
      v.transform((value) => value === "true")
    ),
  ])
);

const VProgramTextEdits = v.pipe(
  v.array(
    v.object({
      oldText: v.pipe(VEditText, v.minLength(1)),
      newText: VEditText,
      replaceAll: VLenientBoolean,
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
        error: `Invalid 'edits'. ${issuesToMessage(parsed.issues)}. Expected [{"oldText": "Squat / 3x5", "newText": "Squat / 5x5"}]`,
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
function isInsideNewText(text: string, edit: IProgramTextEdit, position: number): boolean {
  return findAll(edit.newText, edit.oldText).some(
    (offset) => position >= offset && text.startsWith(edit.newText, position - offset)
  );
}

function applyEdit(text: string, edit: IProgramTextEdit): IEither<string, string> {
  if (edit.oldText === edit.newText) {
    return { success: false, error: "newText is the same as oldText" };
  }
  const positions = findAll(text, edit.oldText);
  if (positions.length === 0) {
    const newTextPosition = edit.newText !== "" ? text.indexOf(edit.newText) : -1;
    return {
      success: false,
      error:
        newTextPosition !== -1
          ? `oldText is not in the program, but newText is, on line ${lineNumberAt(text, newTextPosition)}. Read the program again with get_program to see if this edit is already done`
          : "oldText is not in the program. Read the program again with get_program and copy the text exactly",
    };
  }
  const pending = positions.filter((p) => !isInsideNewText(text, edit, p));
  if (pending.length === 0) {
    return {
      success: false,
      error: `newText is already on line ${lineNumberAt(text, positions[0])}, so this edit looks done. To add another copy, put more of the text around it in oldText`,
    };
  }
  if (positions.length > 1 && !edit.replaceAll) {
    const lines = positions.map((p) => lineNumberAt(text, p)).join(", ");
    return {
      success: false,
      error: `oldText is in the program ${positions.length} times (lines ${lines}). Add the lines around it until it matches once, or set replaceAll to change every place`,
    };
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
