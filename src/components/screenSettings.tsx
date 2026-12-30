import { JSX, memo, useEffect, useState } from "react";
import { View, Pressable, Linking, Platform } from "react-native";
import { Text } from "./primitives/text";
import { IDispatch } from "../ducks/types";
import { MenuItem, MenuItemWrapper } from "./menuItem";
import {
  Thunk_pushScreen,
  Thunk_exportStorage,
  Thunk_exportHistoryToCSV,
  Thunk_exportProgramsToText,
} from "../ducks/thunks";
import { MenuItemEditable } from "./menuItemEditable";
import { Rm1Formula_fromSettings, Rm1Formula_name } from "../models/rm1Formula";
import { lb } from "lens-shmens";
import { InternalLink } from "../internalLink";
import { IUser } from "../models/user";
import { ClipboardUtils_copy } from "../utils/clipboard";
import { Share_generateProfileLink } from "../models/share";
import { IEffortScale, IImportSession, ILengthUnit, ISettings, IStats, ISubscription, IUnit } from "../types";
import { Effort_scale } from "../models/effort";
import { WhatsNew_showWhatsNew } from "../models/whatsnewUtils";
import { ImporterStorage } from "./importerStorage";
import { ImporterProgram } from "./importerProgram";
import { useNavOptions } from "../navigation/useNavOptions";
import { GroupHeader } from "./groupHeader";
import { StringUtils_truncate } from "../utils/string";
import { IconDiscord } from "./icons/iconDiscord";
import { IconSpeaker } from "./icons/iconSpeaker";
import { ImporterLiftosaurCsv } from "./importerLiftosaurCsv";
import { navigateToModal } from "../navigation/navigationService";
import { HealthSync_eligibleForAppleHealth, HealthSync_eligibleForGoogleHealth } from "../lib/healthSync";
import { INavCommon } from "../models/state";
import { Stats_getCurrentBodyweight, Stats_getCurrentBodyfat } from "../models/stats";
import { Weight_print } from "../models/weight";
import { Settings_getTextSize, TEXT_SIZE_MIN, TEXT_SIZE_MAX, TEXT_SIZE_STEP } from "../models/settings";
import { TextSize_apply } from "../utils/textSize";
import { useOsFontScale } from "../utils/fontScale";
import { LinkButton } from "./linkButton";
import { Features_isEnabled } from "../utils/features";
import { Slider } from "./primitives/slider";
import { usePerfRenderCount } from "../utils/usePerfRenderCount";
import { RecapDefinition_2026 } from "../models/recap/recapDefinition";

interface IProps {
  dispatch: IDispatch;
  subscription: ISubscription;
  tempUserId?: string;
  stats: IStats;
  user?: IUser;
  currentProgramName?: string;
  settings: ISettings;
  importSessions?: IImportSession[];
  navCommon: INavCommon;
  showYearRecap?: boolean;
}

function openExternal(url: string): void {
  Linking.openURL(url).catch(() => undefined);
}

function ScreenSettingsInner(props: IProps): JSX.Element {
  usePerfRenderCount("ScreenSettings");
  const [isCopied, setIsCopied] = useState<boolean>(false);
  const osFontScale = useOsFontScale();
  // This screen reads settings via `untrack`, so it doesn't re-render when `theme` changes.
  // Track the choice locally so the select shows the tap instead of snapping back.
  const [theme, setTheme] = useState<"dark" | "light" | undefined>(props.settings.theme);
  useEffect(() => {
    setTheme(props.settings.theme);
  }, [props.settings]);
  const currentBodyweight = Stats_getCurrentBodyweight(props.stats);
  const currentBodyfat = Stats_getCurrentBodyfat(props.stats);

  useNavOptions({ navTitle: "Me", navHelpKey: "settings" });

  return (
    <View className="px-gutter">
      {props.showYearRecap && (
        <MenuItem
          shouldShowRightArrow={true}
          name={`Your ${RecapDefinition_2026.year} wrapped`}
          onClick={() => navigateToModal("yearRecapModal")}
        />
      )}
      <MenuItem
        shouldShowRightArrow={true}
        name="Program"
        value={
          props.navCommon.unseenProgramEdits ? (
            <View className="flex-row items-center gap-2">
              <Text className="text-text-secondary">{props.currentProgramName}</Text>
              <View testID="program-edits-dot" className="w-2 h-2 rounded-full bg-background-error" />
            </View>
          ) : (
            props.currentProgramName
          )
        }
        onClick={() => {
          props.dispatch(Thunk_pushScreen("programs"));
        }}
      />
      <GroupHeader name="Account" topPadding={true} />
      <MenuItem
        name="Account"
        value={
          props.user?.email == null ? (
            <Text className="text-text-error">Not signed in</Text>
          ) : props.user?.email === "noemail@example.com" ? (
            "Signed In"
          ) : (
            StringUtils_truncate(props.user?.email || "", 30)
          )
        }
        shouldShowRightArrow={true}
        onClick={() => props.dispatch(Thunk_pushScreen("account"))}
      />
      <MenuItemEditable
        type="text"
        name="Nickname"
        value={props.settings.nickname || ""}
        nextLine={
          <View className="pb-1" style={{ marginTop: -8 }}>
            <Text className="text-xs text-text-secondary">Used for profile page if you have an account</Text>
          </View>
        }
        onChange={(newValue) => {
          props.dispatch({
            type: "UpdateSettings",
            lensRecording: lb<ISettings>()
              .p("nickname")
              .record(newValue ? newValue : undefined),
            desc: "Update nickname",
          });
        }}
      />
      {props.user && (
        <MenuItemEditable
          type="boolean"
          name="Is Profile Page Public?"
          value={props.settings.isPublicProfile ? "true" : "false"}
          nextLine={
            props.user?.id && props.settings.isPublicProfile ? (
              <View className="pb-1" style={{ marginTop: -8 }}>
                <View className="flex-row">
                  <Pressable
                    className="mr-auto"
                    onPress={() => {
                      const text = Share_generateProfileLink(props.user!.id);
                      if (text != null) {
                        ClipboardUtils_copy(text);
                        setIsCopied(true);
                      }
                    }}
                  >
                    <Text className="text-xs underline text-text-link">Copy Link To Clipboard</Text>
                  </Pressable>
                  <View className="ml-4">
                    <InternalLink
                      name="public-profile-page"
                      href={`/profile/${props.user.id}`}
                      className="text-xs underline text-text-link"
                    >
                      Open Public Profile Page
                    </InternalLink>
                  </View>
                </View>
                {isCopied && <Text className="text-xs italic text-text-success">Copied!</Text>}
              </View>
            ) : undefined
          }
          onChange={(newValue) => {
            if (props.user != null) {
              props.dispatch({
                type: "UpdateSettings",
                lensRecording: lb<ISettings>()
                  .p("isPublicProfile")
                  .record(newValue === "true"),
                desc: "Toggle public profile",
              });
            }
          }}
        />
      )}

      <MenuItem
        name="Friends"
        value={
          props.navCommon.pendingFollowRequests ? (
            <View
              testID="friends-pending-badge"
              className="items-center justify-center h-5 px-2 rounded-full min-w-5 bg-background-error"
            >
              <Text className="text-xs font-semibold text-text-alwayswhite">
                {props.navCommon.pendingFollowRequests}
              </Text>
            </View>
          ) : undefined
        }
        shouldShowRightArrow={true}
        onClick={() => props.dispatch(Thunk_pushScreen("friends"))}
      />

      <MenuItem
        name="API Keys"
        shouldShowRightArrow={true}
        onClick={() => props.dispatch(Thunk_pushScreen("apiKeys"))}
      />

      <GroupHeader name="My Measurements" topPadding={true} />
      {currentBodyweight && (
        <MenuItem
          name="Bodyweight"
          value={Weight_print(currentBodyweight)}
          shouldShowRightArrow={true}
          onClick={() => props.dispatch(Thunk_pushScreen("measurements", { key: "weight" }))}
        />
      )}
      {currentBodyfat && (
        <MenuItem
          name="Bodyfat"
          value={Weight_print(currentBodyfat)}
          shouldShowRightArrow={true}
          onClick={() => props.dispatch(Thunk_pushScreen("measurements", { key: "bodyfat" }))}
        />
      )}
      <MenuItem
        name="Measurements"
        shouldShowRightArrow={true}
        onClick={() => props.dispatch(Thunk_pushScreen("measurements"))}
      />
      <MenuItem
        name="Sleep & Nutrition"
        shouldShowRightArrow={true}
        onClick={() => props.dispatch(Thunk_pushScreen("sleepNutrition"))}
      />

      <GroupHeader name="Workout" topPadding={true} />
      <MenuItem
        name="Exercises"
        onClick={() => props.dispatch(Thunk_pushScreen("exercises"))}
        shouldShowRightArrow={true}
      />
      <MenuItem
        name="Muscle Groups"
        onClick={() => props.dispatch(Thunk_pushScreen("muscleGroups"))}
        shouldShowRightArrow={true}
      />
      <MenuItem name="Timers" onClick={() => props.dispatch(Thunk_pushScreen("timers"))} shouldShowRightArrow={true} />
      <MenuItem
        name="1RM Formula"
        value={Rm1Formula_name(Rm1Formula_fromSettings(props.settings))}
        onClick={() => props.dispatch(Thunk_pushScreen("rm1Formula"))}
        shouldShowRightArrow={true}
      />
      <MenuItemEditable
        type="select"
        name="Effort Scale"
        value={Effort_scale(props.settings)}
        values={[
          ["rpe", "RPE"],
          ["rir", "RIR"],
        ]}
        nextLine={
          <View className="pb-1" style={{ marginTop: -8 }}>
            <Text className="text-xs text-text-secondary">RIR logs reps in reserve with one tap after each set</Text>
          </View>
        }
        onChange={(newValue) => {
          props.dispatch({
            type: "UpdateSettings",
            lensRecording: lb<ISettings>()
              .p("workoutSettings")
              .p("effortScale")
              .record(newValue as IEffortScale),
            desc: "Change effort scale",
          });
        }}
      />
      <MenuItem
        name="Notifications"
        onClick={() => props.dispatch(Thunk_pushScreen("notifications"))}
        shouldShowRightArrow={true}
      />
      {props.settings.gyms.length > 1 && (
        <MenuItemEditable
          type="select"
          name="Current Gym"
          value={props.settings.currentGymId ?? props.settings.gyms[0].id}
          values={props.settings.gyms.map((g) => [g.id, g.name])}
          onChange={(newValue) => {
            if (newValue != null) {
              props.dispatch({
                type: "UpdateSettings",
                lensRecording: lb<ISettings>().p("currentGymId").record(newValue),
                desc: "Change current gym",
              });
            }
          }}
        />
      )}
      <MenuItem
        shouldShowRightArrow={true}
        name="Available Equipment"
        onClick={() => {
          if (props.settings.gyms.length > 1) {
            props.dispatch(Thunk_pushScreen("gyms"));
          } else {
            props.dispatch(Thunk_pushScreen("plates"));
          }
        }}
      />
      <MenuItemEditable
        type="select"
        name="Weight Units"
        value={props.settings.units}
        values={[
          ["kg", "kg"],
          ["lb", "lb"],
        ]}
        onChange={(newValue) => {
          props.dispatch({
            type: "UpdateSettings",
            lensRecording: lb<ISettings>()
              .p("units")
              .record(newValue as IUnit),
            desc: "Change weight units",
          });
        }}
      />
      <MenuItemEditable
        type="select"
        name="Length Units"
        value={props.settings.lengthUnits}
        values={[
          ["cm", "cm"],
          ["in", "in"],
        ]}
        onChange={(newValue) => {
          props.dispatch({
            type: "UpdateSettings",
            lensRecording: lb<ISettings>()
              .p("lengthUnits")
              .record(newValue as ILengthUnit),
            desc: "Change length units",
          });
        }}
      />
      <MenuItemEditable
        type="select"
        name="Week starts from:"
        value={props.settings.startWeekFromMonday ? "true" : "false"}
        values={[
          ["false", "Sunday"],
          ["true", "Monday"],
        ]}
        onChange={(newValue) => {
          props.dispatch({
            type: "UpdateSettings",
            lensRecording: lb<ISettings>()
              .p("startWeekFromMonday")
              .record(newValue === "true"),
            desc: "Toggle week start day",
          });
        }}
      />
      {(Platform.OS === "ios" || Platform.OS === "android") && (
        <MenuItemEditable
          type="boolean"
          name="Always On Display"
          value={props.settings.alwaysOnDisplay ? "true" : "false"}
          onChange={(newValue) => {
            props.dispatch({
              type: "UpdateSettings",
              lensRecording: lb<ISettings>()
                .p("alwaysOnDisplay")
                .record(newValue === "true"),
              desc: "Toggle always-on display",
            });
          }}
        />
      )}
      {(Platform.OS === "ios" || Platform.OS === "android") && (
        <View>
          <GroupHeader name="Sound" topPadding={true} />
          <MenuItemEditable
            type="boolean"
            name="Vibration"
            value={props.settings.vibration ? "true" : "false"}
            onChange={(newValue) => {
              props.dispatch({
                type: "UpdateSettings",
                lensRecording: lb<ISettings>()
                  .p("vibration")
                  .record(newValue === "true"),
                desc: "Toggle vibration",
              });
            }}
          />
          <MenuItemWrapper name="volume">
            <View className="flex-row items-center py-2">
              <View className="mr-2">
                <IconSpeaker />
              </View>
              <View className="flex-row flex-1">
                <Slider
                  value={props.settings.volume}
                  min={0}
                  max={1}
                  step={0.01}
                  onChange={(value) => {
                    props.dispatch({
                      type: "UpdateSettings",
                      lensRecording: lb<ISettings>().p("volume").record(value),
                      desc: "Change volume",
                    });
                  }}
                />
              </View>
            </View>
          </MenuItemWrapper>
        </View>
      )}
      {(HealthSync_eligibleForAppleHealth() || HealthSync_eligibleForGoogleHealth()) && (
        <>
          <GroupHeader name="Sync" topPadding={true} />
          {HealthSync_eligibleForGoogleHealth() && (
            <MenuItem
              shouldShowRightArrow={true}
              name="Google Health Connect"
              onClick={() => props.dispatch(Thunk_pushScreen("googleHealth"))}
            />
          )}
          {HealthSync_eligibleForAppleHealth() && (
            <MenuItem
              shouldShowRightArrow={true}
              name="Apple Health"
              onClick={() => props.dispatch(Thunk_pushScreen("appleHealth"))}
            />
          )}
        </>
      )}
      <GroupHeader name="Appearance" topPadding={true} />
      <MenuItemWrapper name="text-size">
        <View className="py-2">
          <View className="flex-row items-center">
            <View className="flex-row items-baseline mr-2">
              <Text className="text-xs">A</Text>
              <Text className="text-lg">A</Text>
            </View>
            <View className="flex-row flex-1">
              <Slider
                value={Settings_getTextSize(props.settings, osFontScale)}
                min={TEXT_SIZE_MIN}
                max={TEXT_SIZE_MAX}
                step={TEXT_SIZE_STEP}
                onChange={(value) => {
                  TextSize_apply(value);
                  props.dispatch({
                    type: "UpdateSettings",
                    lensRecording: lb<ISettings>().p("textSize").record(value),
                    desc: "Change text size",
                  });
                }}
              />
            </View>
          </View>
          <View className="flex-row items-center justify-between mt-1">
            <Text className="text-xs text-text-secondary">
              {props.settings.textSize == null ? "Matching your device text size" : "Set in the app"}
            </Text>
            {props.settings.textSize != null && (
              <LinkButton
                name="text-size-reset"
                className="text-xs font-normal"
                onClick={() => {
                  TextSize_apply(Settings_getTextSize({ ...props.settings, textSize: undefined }, osFontScale));
                  props.dispatch({
                    type: "UpdateSettings",
                    lensRecording: lb<ISettings>().p("textSize").record(undefined),
                    desc: "Follow device text size",
                  });
                }}
              >
                Use device size
              </LinkButton>
            )}
          </View>
        </View>
      </MenuItemWrapper>
      <MenuItemEditable
        type="select"
        name="Theme"
        value={theme ?? "system"}
        values={[
          ["system", "System"],
          ["light", "Light"],
          ["dark", "Dark"],
        ]}
        onChange={(newValue) => {
          const newTheme = newValue === "dark" || newValue === "light" ? newValue : undefined;
          setTheme(newTheme);
          props.dispatch({
            type: "UpdateSettings",
            lensRecording: lb<ISettings>().p("theme").record(newTheme),
            desc: "Change theme",
          });
        }}
      />
      {Features_isEnabled("affiliates", props.user?.id ?? props.tempUserId) && (
        <>
          <GroupHeader name="Earn money with Liftosaur" topPadding={true} />
          <MenuItem
            expandName={true}
            name="Affiliate Program"
            onClick={() => navigateToModal("affiliateModal")}
            value={props.settings.affiliateEnabled ? "On" : "Off"}
            shouldShowRightArrow={true}
          />
        </>
      )}
      <GroupHeader name="Import / Export" topPadding={true} />
      <MenuItemWrapper name="Export data to JSON file" onClick={() => props.dispatch(Thunk_exportStorage())}>
        <View className="py-3">
          <Text className="text-base text-text-primary">Export data to JSON file</Text>
        </View>
      </MenuItemWrapper>
      <MenuItemWrapper name="Export history to CSV file" onClick={() => props.dispatch(Thunk_exportHistoryToCSV())}>
        <View className="py-3">
          <Text className="text-base text-text-primary">Export history to CSV file</Text>
        </View>
      </MenuItemWrapper>
      <MenuItemWrapper
        name="Export all programs to text file"
        onClick={() => props.dispatch(Thunk_exportProgramsToText())}
      >
        <View className="py-3">
          <Text className="text-base text-text-primary">Export all programs to text file</Text>
        </View>
      </MenuItemWrapper>
      <ImporterLiftosaurCsv dispatch={props.dispatch} />
      <ImporterStorage dispatch={props.dispatch} />
      <ImporterProgram dispatch={props.dispatch} />
      <MenuItemWrapper
        name="Import history from other apps"
        onClick={() => navigateToModal("importFromOtherAppsModal")}
      >
        <View className="py-3">
          <Text className="text-base text-text-primary">Import history from other apps</Text>
        </View>
      </MenuItemWrapper>
      {(props.importSessions ?? []).length > 0 && (
        <MenuItem
          shouldShowRightArrow={true}
          name="Recent imports"
          onClick={() => props.dispatch(Thunk_pushScreen("recentImports"))}
        />
      )}

      <GroupHeader name="Miscellaneous" topPadding={true} />
      <MenuItem name="Changelog" onClick={() => WhatsNew_showWhatsNew(props.dispatch)} />
      <Pressable
        className="py-3 border-b border-border-neutral"
        onPress={() => openExternal("mailto:info@liftosaur.com")}
      >
        <Text className="text-base text-text-primary">Contact Us</Text>
      </Pressable>
      <Pressable
        className="py-3 border-b border-border-neutral"
        onPress={() => openExternal("https://discord.com/invite/AAh3cvdBRs")}
      >
        <View className="flex-row items-center">
          <View className="pr-2">
            <IconDiscord />
          </View>
          <Text className="text-base text-text-primary">Discord Server</Text>
        </View>
      </Pressable>
      <Pressable
        className="py-3 border-b border-border-neutral"
        onPress={() => openExternal("https://www.liftosaur.com/privacy.html")}
      >
        <Text className="text-base text-text-primary">Privacy Policy</Text>
      </Pressable>
      <Pressable
        className="py-3 border-b border-border-neutral"
        onPress={() => openExternal("https://www.liftosaur.com/terms.html")}
      >
        <Text className="text-base text-text-primary">Terms & Conditions</Text>
      </Pressable>
      <Pressable
        className="py-3 border-b border-border-neutral"
        onPress={() => openExternal("https://www.liftosaur.com/licenses.html")}
      >
        <Text className="text-base text-text-primary">Licenses</Text>
      </Pressable>
      <Pressable
        className="py-3 border-b border-border-neutral"
        onPress={() => openExternal("https://www.liftosaur.com/doc")}
      >
        <Text className="text-base text-text-primary">Documentation</Text>
      </Pressable>
      <Pressable
        className="py-3 border-b border-border-neutral"
        onPress={() => openExternal("https://github.com/astashov/liftosaur")}
      >
        <Text className="text-base text-text-primary">Source Code on Github</Text>
      </Pressable>
      <Pressable
        className="py-3 border-b border-border-neutral"
        onPress={() => openExternal("https://github.com/astashov/liftosaur/discussions")}
      >
        <Text className="text-base text-text-primary">📍 Roadmap</Text>
      </Pressable>
    </View>
  );
}

export const ScreenSettings = memo(ScreenSettingsInner);
