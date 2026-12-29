import "mocha";
import { expect } from "chai";
import { IOrdinal, IOrdinalOp, Ordinal_compare } from "../src/models/ordinal";

const at = (n: number): IOrdinal => ({ ordinal: () => n });

describe("Ordinal_compare", () => {
  const cases: [IOrdinalOp, boolean, boolean, boolean][] = [
    // [op, result when 1 vs 2, 2 vs 2, 3 vs 2]
    [">", false, false, true],
    ["<", true, false, false],
    [">=", false, true, true],
    ["<=", true, true, false],
    ["==", false, true, false],
    ["!=", true, false, true],
  ];

  for (const [op, lessCase, equalCase, greaterCase] of cases) {
    it(`applies ${op} to ordinals`, () => {
      expect(Ordinal_compare(op, at(1), at(2))).to.equal(lessCase);
      expect(Ordinal_compare(op, at(2), at(2))).to.equal(equalCase);
      expect(Ordinal_compare(op, at(3), at(2))).to.equal(greaterCase);
    });
  }
});
