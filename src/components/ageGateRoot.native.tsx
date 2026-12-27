import React, { useCallback, useEffect, useRef, useState } from "react";
import { IEnv } from "../models/state";
import {
  AgeGate_attribution,
  AgeGate_logUserId,
  AgeGateRun_finish,
  AgeGateRun_initial,
  AgeGateRun_start,
  IAgeGateAttribution,
  IAgeGateRun,
} from "../models/ageGate";
import { AgeGateStore_read, AgeGateStore_write } from "../utils/ageGateStore";
import { AgeSignals_check, AgeSignals_platform } from "../utils/ageSignals";
import { DeviceId_get } from "../utils/deviceId";
import { LogUtils_log } from "../utils/log";
import { ScreenAgeBlocked } from "./screenAgeBlocked";

export function AgeGateRoot(props: {
  env: IEnv;
  children: (attribution: IAgeGateAttribution) => React.ReactNode;
}): React.JSX.Element {
  const [run, setRun] = useState<IAgeGateRun>(() => AgeGateRun_initial(AgeGateStore_read()));
  const runRef = useRef(run);

  const check = useCallback(async () => {
    const started = AgeGateRun_start(runRef.current);
    runRef.current = started;
    setRun(started);
    const signal = await AgeSignals_check();
    const result = AgeGateRun_finish(runRef.current, started.requestId, AgeSignals_platform, signal);
    runRef.current = result.run;
    setRun(result.run);
    if (result.persist) {
      AgeGateStore_write(result.persist);
    }
    if (result.log) {
      const context = await props.env.service.getUserContext().catch(() => undefined);
      const userId = AgeGate_logUserId(context?.account?.id, await DeviceId_get());
      LogUtils_log(userId, result.log.action, {}, [], undefined, undefined, result.log.detail);
    }
  }, [props.env]);

  useEffect(() => {
    check();
  }, [check]);

  if (run.decision === "blocked") {
    return <ScreenAgeBlocked env={props.env} isChecking={run.pending} onCheckAgain={check} />;
  }
  return <>{props.children(AgeGate_attribution(run))}</>;
}
