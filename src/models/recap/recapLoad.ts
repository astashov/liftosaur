import { IUnit } from "../../types";
import { RecapCards_build } from "./recapCards";
import { RecapFacts_finish, RecapFacts_start, RecapFacts_step } from "./recapFacts";
import { RecapSnapshot_parse, RecapSnapshot_serialize } from "./recapSnapshot";
import { IRecapCard, IRecapContext, IRecapDefinition, IRecapRecord } from "./recapTypes";

const CHUNK_BUDGET_MS = 8;

export interface IRecapLoadDeps {
  readSnapshot: () => Promise<unknown>;
  writeSnapshot: (json: string) => Promise<void>;
  nextFrame: () => Promise<void>;
  now: () => number;
  isCancelled: () => boolean;
}

export interface IRecapLoadInput {
  records: IRecapRecord[];
  definition: IRecapDefinition;
  ctx: IRecapContext;
  unit: IUnit;
  owner: string;
  debug?: boolean;
}

export type IRecapLoadResult = { kind: "cards"; cards: IRecapCard[] } | { kind: "notEnough" } | { kind: "cancelled" };

export async function RecapLoad_cards(input: IRecapLoadInput, deps: IRecapLoadDeps): Promise<IRecapLoadResult> {
  const debug = input.debug === true;
  const stored = debug ? undefined : await deps.readSnapshot().catch(() => undefined);
  if (deps.isCancelled()) {
    return { kind: "cancelled" };
  }
  const saved = RecapSnapshot_parse(stored, input.definition, input.owner, input.unit);
  if (saved != null) {
    return { kind: "cards", cards: saved };
  }
  const fold = RecapFacts_start(input.records, input.definition, input.ctx);
  while (!RecapFacts_step(fold, CHUNK_BUDGET_MS, deps.now)) {
    await deps.nextFrame();
    if (deps.isCancelled()) {
      return { kind: "cancelled" };
    }
  }
  const cards = RecapCards_build(RecapFacts_finish(fold), input.definition, input.unit, debug);
  if (cards == null) {
    return { kind: "notEnough" };
  }
  if (deps.isCancelled()) {
    return { kind: "cancelled" };
  }
  if (debug) {
    return { kind: "cards", cards };
  }
  await deps
    .writeSnapshot(RecapSnapshot_serialize(cards, input.definition, input.owner, input.unit))
    .catch(() => undefined);
  return { kind: "cards", cards };
}
