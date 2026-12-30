import "mocha";
import { expect } from "chai";
import {
  ProgramTextEdits_apply,
  ProgramTextEdits_changedLines,
  ProgramTextEdits_parse,
} from "../lambda/utils/programTextEdits";

const PROGRAM = `# Week 1
## Push
Bench Press / 3x5 100lb
Lateral Raise / 3x15 15lb

# Week 2
## Push
Bench Press / 3x5 100lb
Lateral Raise / 3x20 15lb
`;

function errorOf(edits: Parameters<typeof ProgramTextEdits_apply>[1], text: string = PROGRAM): string {
  const result = ProgramTextEdits_apply(text, edits);
  return result.success ? "" : result.error;
}

describe("programTextEdits", () => {
  it("replaces one place and leaves every other character alone", () => {
    const result = ProgramTextEdits_apply(PROGRAM, [
      { oldText: "Lateral Raise / 3x20 15lb", newText: "Lateral Raise / 4x20 15lb" },
    ]);
    expect(result).to.deep.equal({ success: true, data: PROGRAM.replace("3x20", "4x20") });
  });

  it("applies later edits to the result of earlier ones", () => {
    const result = ProgramTextEdits_apply(PROGRAM, [
      { oldText: "3x20 15lb", newText: "3x20 20lb" },
      { oldText: "20lb", newText: "25lb" },
    ]);
    expect(result).to.deep.equal({ success: true, data: PROGRAM.replace("3x20 15lb", "3x20 25lb") });
  });

  it("refuses text that matches several places and names the lines", () => {
    const error = errorOf([{ oldText: "Bench Press / 3x5 100lb", newText: "Bench Press / 5x5 100lb" }]);
    expect(error).to.include("2 times (lines 3, 8)");
    expect(error).to.include("replaceAll");
  });

  it("changes every place with replaceAll", () => {
    const result = ProgramTextEdits_apply(PROGRAM, [{ oldText: "3x5 100lb", newText: "5x5 100lb", replaceAll: true }]);
    expect(result).to.deep.equal({ success: true, data: PROGRAM.split("3x5 100lb").join("5x5 100lb") });
  });

  it("applies none of the edits when one fails, and says which one", () => {
    const error = errorOf([
      { oldText: "3x20 15lb", newText: "3x20 20lb" },
      { oldText: "Squat / 3x5", newText: "Squat / 5x5" },
    ]);
    expect(error).to.include("Nothing was saved. edits[1]");
    expect(error).to.include("get_program");
  });

  describe("when the same edit is sent again after a lost reply", () => {
    function repeat(edit: Parameters<typeof ProgramTextEdits_apply>[1][number]): string {
      const once = ProgramTextEdits_apply(PROGRAM, [edit]);
      expect(once.success).to.equal(true);
      return errorOf([edit], once.success ? once.data : "");
    }

    it("says where the new text of a replacement is", () => {
      expect(repeat({ oldText: "3x20 15lb", newText: "3x20 20lb" })).to.include("but newText is, on line 9");
    });

    it("doesn't insert the same line twice", () => {
      const pushdown = "\nTriceps Pushdown / 3x12 40lb";
      const oldText = "Lateral Raise / 3x20 15lb";
      expect(repeat({ oldText, newText: oldText + pushdown })).to.include("looks done");
      expect(repeat({ oldText: "100lb", newText: "100lb 90s", replaceAll: true })).to.include("looks done");
    });

    it("doesn't insert a block twice when the block holds the old text again", () => {
      const oldText = "Lateral Raise / 3x20 15lb";
      const newText = `${oldText}\n\n## Push 2\nBench Press / 3x8 80lb\n${oldText}`;
      expect(repeat({ oldText, newText })).to.include("looks done");
      expect(repeat({ oldText, newText, replaceAll: true })).to.include("looks done");
    });
  });

  it("skips the places that already have the new text with replaceAll", () => {
    const half = PROGRAM.replace("3x5 100lb", "3x5 100lb 90s");
    const result = ProgramTextEdits_apply(half, [{ oldText: "3x5 100lb", newText: "3x5 100lb 90s", replaceAll: true }]);
    expect(result).to.deep.equal({ success: true, data: PROGRAM.split("3x5 100lb").join("3x5 100lb 90s") });
  });

  it("deletes text with an empty newText", () => {
    const result = ProgramTextEdits_apply(PROGRAM, [{ oldText: "Lateral Raise / 3x20 15lb\n", newText: "" }]);
    expect(result).to.deep.equal({ success: true, data: PROGRAM.replace("Lateral Raise / 3x20 15lb\n", "") });
  });

  it("accepts replaceAll as a string or null, and Windows line ends", () => {
    const parsed = ProgramTextEdits_parse([
      { oldText: "a\r\nb", newText: "c\r\nd", replaceAll: "true" },
      { oldText: "a", newText: "", replaceAll: null },
    ]);
    expect(parsed).to.deep.equal({
      success: true,
      data: [
        { oldText: "a\nb", newText: "c\nd", replaceAll: true },
        { oldText: "a", newText: "", replaceAll: null },
      ],
    });
  });

  it("names the wrong field and explains the expected shape when edits are malformed", () => {
    const wrongField = ProgramTextEdits_parse([{ oldText: "a", newText: "b", replaceAll: "yes" }]);
    expect(wrongField.success ? "" : wrongField.error).to.include("replaceAll");
    for (const raw of [undefined, [], "text", [{ oldText: "", newText: "a" }], [{ old: "a", new: "b" }]]) {
      const parsed = ProgramTextEdits_parse(raw);
      expect(parsed.success).to.equal(false);
      expect(parsed.success ? "" : parsed.error).to.include('"oldText"');
    }
  });

  it("lists only the changed lines", () => {
    expect(ProgramTextEdits_changedLines(PROGRAM, PROGRAM.replace("3x20", "4x20"))).to.equal(
      "- Lateral Raise / 3x20 15lb\n+ Lateral Raise / 4x20 15lb"
    );
  });
});
