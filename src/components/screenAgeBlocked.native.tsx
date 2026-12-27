import React, { useEffect, useState } from "react";
import { Platform, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Text } from "./primitives/text";
import { Button } from "./button";
import { IEnv } from "../models/state";
import { IAccount } from "../models/account";
import {
  AccountDeletion_canRecheckAge,
  AccountDeletion_confirmed,
  AccountDeletion_deviceFinished,
  AccountDeletion_isBusy,
  AccountDeletion_remoteFinished,
  AccountDeletion_request,
  AccountDeletion_showsAccount,
  IAccountDeletionPhase,
  IAccountDeletionStep,
} from "../models/accountDeletion";
import { Dialog_confirm } from "../utils/dialog";
import { DeviceSignOut_run } from "../utils/deviceSignOut";
import { getIdbKey } from "../ducks/reducer";

const fixAgeText =
  Platform.OS === "ios"
    ? "If the age is wrong, a parent can change it in Settings > Family, or you can update the birthday in your Apple Account settings. Then tap Check again."
    : "If the age is wrong, a parent can change it in Google Family Link, or you can verify your age in the Play Store settings. Then tap Check again.";

async function clearDevice(env: IEnv, accountId: string): Promise<boolean> {
  try {
    await DeviceSignOut_run(env, { isDebugAccount: false });
    await env.persistence.delete(`liftosaur_${accountId}`);
    await env.persistence.delete(await getIdbKey());
    return true;
  } catch {
    return false;
  }
}

export function ScreenAgeBlocked(props: {
  env: IEnv;
  isChecking: boolean;
  onCheckAgain: () => void;
}): React.JSX.Element {
  const [account, setAccount] = useState<IAccount | undefined>(undefined);
  const [phase, setPhase] = useState<IAccountDeletionPhase>("idle");

  useEffect(() => {
    props.env.service
      .getUserContext()
      .then((context) => setAccount(context.account))
      .catch(() => undefined);
  }, [props.env]);

  const run = async (step: IAccountDeletionStep): Promise<void> => {
    setPhase(step.phase);
    if (!account || !step.effect) {
      return;
    }
    if (step.effect === "confirm") {
      const confirmed = await Dialog_confirm(
        `This permanently deletes the Liftosaur account ${account.email ?? account.id} and all its workouts, programs and history, on the server and on this phone. This cannot be undone.`
      );
      return run(AccountDeletion_confirmed(step.phase, confirmed));
    }
    if (step.effect === "deleteRemote") {
      const deleted = await props.env.service.deleteAccount().catch(() => false);
      return run(AccountDeletion_remoteFinished(step.phase, deleted));
    }
    return run(AccountDeletion_deviceFinished(step.phase, await clearDevice(props.env, account.id)));
  };

  const busy = AccountDeletion_isBusy(phase);
  const canRecheck = AccountDeletion_canRecheckAge(phase) && !props.isChecking;

  return (
    <SafeAreaView style={{ flex: 1 }} className="bg-background-default">
      <ScrollView contentContainerClassName="px-6 py-10">
        <Text className="mb-4 text-2xl font-bold text-text-primary">Liftosaur is for ages 13 and up</Text>
        <Text className="mb-4 text-base text-text-primary">
          {Platform.OS === "ios" ? "The App Store" : "Google Play"} says the person using this phone is under 13, so
          Liftosaur can't be used on it. Nothing has been deleted.
        </Text>
        <Text className="mb-6 text-base text-text-secondary">{fixAgeText}</Text>
        <Button
          name="age-check-again"
          testID="age-check-again"
          kind="purple"
          buttonSize="lg"
          isLoading={props.isChecking}
          disabled={!canRecheck}
          onPress={props.onCheckAgain}
        >
          Check again
        </Button>
        {account && AccountDeletion_showsAccount(phase) && (
          <View className="mt-10">
            <Text className="mb-3 text-sm text-text-secondary">
              Signed in as {account.email ?? account.id}. This account may belong to someone else, such as a parent.
            </Text>
            <Button
              name="age-delete-account"
              testID="age-delete-account"
              kind="red"
              buttonSize="md"
              isLoading={busy}
              disabled={busy}
              onPress={() => run(AccountDeletion_request(phase))}
            >
              Delete the Liftosaur account signed in on this phone
            </Button>
            {phase === "remoteFailed" && (
              <Text className="mt-3 text-sm text-text-error">
                Could not delete the account. Check the connection and try again.
              </Text>
            )}
            {phase === "deviceFailed" && (
              <Text className="mt-3 text-sm text-text-error">
                The account is deleted, but this phone still has some of its data. Tap the button to finish.
              </Text>
            )}
          </View>
        )}
        {phase === "done" && (
          <Text className="mt-10 text-sm text-text-secondary">The account and its data on this phone are deleted.</Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
