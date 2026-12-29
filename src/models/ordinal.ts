export interface IOrdinal {
  ordinal(): number;
}

export type IOrdinalOp = ">" | "<" | ">=" | "<=" | "==" | "!=";

export function Ordinal_compare<T extends IOrdinal>(op: IOrdinalOp, a: T, b: T): boolean {
  const diff = a.ordinal() - b.ordinal();
  switch (op) {
    case ">":
      return diff > 0;
    case "<":
      return diff < 0;
    case ">=":
      return diff >= 0;
    case "<=":
      return diff <= 0;
    case "==":
      return diff === 0;
    case "!=":
      return diff !== 0;
  }
}
