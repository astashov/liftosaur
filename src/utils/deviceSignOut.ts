import { IEnv } from "../models/state";
import { lg } from "./posthog";
import { SignOut_google } from "./signIn";

export async function DeviceSignOut_run(env: IEnv, opts: { isDebugAccount: boolean }): Promise<void> {
  await env.push?.unregisterBeforeSignout();
  await env.service.signout();
  // A debug sandbox borrows the device's native auth, so logging out of it must only drop the
  // debug session - tearing down the keychain/Google/watch auth here would wipe the admin's own
  // real persisted login.
  if (opts.isDebugAccount) {
    return;
  }
  try {
    await env.keychain.clearAuthToken();
  } catch (e) {
    lg("ls-keychain-clear-auth-fail", { error: e instanceof Error ? e.message : String(e) });
  }
  await SignOut_google();
  env.watch.sendClearAuthToWatch();
}
