// Web stub for OTA module — App.native.tsx is the only caller, so the web
// build never executes these. They exist purely so tsc can resolve the import.

export function Ota_activeBundleIdSync(): string | null {
  return null;
}

export async function Ota_init(_hasRollbarToken: boolean): Promise<void> {
  return;
}

export async function Ota_activeBundleId(): Promise<string | null> {
  return null;
}

export async function Ota_revertToEmbedded(): Promise<void> {
  return;
}
