import { IUnit } from "../../types";
import { IRecapCard, IRecapDefinition } from "./recapTypes";

const SNAPSHOT_FORMAT = 3;

interface IRecapSnapshot {
  format: number;
  definitionId: string;
  rulesVersion: number;
  owner: string;
  unit: IUnit;
  cards: IRecapCard[];
}

export function RecapSnapshot_key(definition: IRecapDefinition, owner: string): string {
  return `recap${definition.id}:${owner}`;
}

export function RecapSnapshot_serialize(
  cards: IRecapCard[],
  definition: IRecapDefinition,
  owner: string,
  unit: IUnit
): string {
  const snapshot: IRecapSnapshot = {
    format: SNAPSHOT_FORMAT,
    definitionId: definition.id,
    rulesVersion: definition.rulesVersion,
    owner,
    unit,
    cards,
  };
  return JSON.stringify(snapshot);
}

function isSnapshot(value: unknown): value is IRecapSnapshot {
  if (value == null || typeof value !== "object") {
    return false;
  }
  const v = value as Partial<IRecapSnapshot>;
  return (
    typeof v.definitionId === "string" &&
    typeof v.rulesVersion === "number" &&
    typeof v.owner === "string" &&
    Array.isArray(v.cards)
  );
}

export function RecapSnapshot_parse(
  json: unknown,
  definition: IRecapDefinition,
  owner: string,
  unit: IUnit
): IRecapCard[] | undefined {
  if (typeof json !== "string") {
    return undefined;
  }
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    return undefined;
  }
  if (
    !isSnapshot(value) ||
    value.format !== SNAPSHOT_FORMAT ||
    value.definitionId !== definition.id ||
    value.rulesVersion !== definition.rulesVersion ||
    value.owner !== owner ||
    value.unit !== unit
  ) {
    return undefined;
  }
  return value.cards;
}
