import { RecapCutoffs_2026 } from "./recapCutoffs2026";
import { IRecapDefinition } from "./recapTypes";

export const RecapDefinition_2026: IRecapDefinition = {
  id: "2026",
  year: 2026,
  rulesVersion: 11,
  showFrom: new Date(2026, 11, 1).getTime(),
  showUntil: new Date(2027, 0, 16).getTime(),
  outlierRatio: 2,
  lifterTypeCutoffs: { arms: 0.23, legs: 0.4, push: 0.4, pull: 0.245 },
  cutoffs: RecapCutoffs_2026,
};
