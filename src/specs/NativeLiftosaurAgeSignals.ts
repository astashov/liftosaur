import type { TurboModule } from "react-native";
import { TurboModuleRegistry } from "react-native";

// eslint-disable-next-line @typescript-eslint/naming-convention
export interface Spec extends TurboModule {
  check(): Promise<{ kind: string; lower?: number; upper?: number; source?: string; code?: string }>;
}

export default TurboModuleRegistry.get<Spec>("LiftosaurAgeSignals");
