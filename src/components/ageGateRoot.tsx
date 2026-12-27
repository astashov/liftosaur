import React from "react";
import { IEnv } from "../models/state";
import { IAgeGateAttribution } from "../models/ageGate";

export function AgeGateRoot(props: {
  env: IEnv;
  children: (attribution: IAgeGateAttribution) => React.ReactNode;
}): React.JSX.Element {
  return <>{props.children("allowed")}</>;
}
