import { IRecapDefinition } from "../../models/recap/recapTypes";
import { IRecapAssetsAction } from "../../models/recap/recapAssets";

export function RecapAssetStore_dir(def: IRecapDefinition): string | undefined {
  return undefined;
}

export async function RecapAssetStore_present(def: IRecapDefinition): Promise<Set<string>> {
  return new Set();
}

export async function RecapAssetStore_sync(def: IRecapDefinition, action: IRecapAssetsAction): Promise<void> {
  return undefined;
}
