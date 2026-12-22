import { JSX, useState } from "react";
import { View, Pressable } from "react-native";
import { TextInput } from "./primitives/textInput";
import { FeedbackPressable } from "./primitives/feedbackPressable";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "./primitives/text";
import { IDispatch } from "../ducks/types";
import { IHistoryRecord, IProgram, ISettings } from "../types";
import { INavCommon } from "../models/state";
import { useNavOptions } from "../navigation/useNavOptions";
import { BuiltinProgramsList } from "./builtinProgramsList";
import { CustomProgramsList } from "./customProgramsList";
import { emptyProgramId, IProgramIndexEntry, Program_selectProgramAndGoHome } from "../models/program";
import { IconMagnifyingGlass } from "./icons/iconMagnifyingGlass";
import { Tailwind_semantic } from "../utils/tailwindConfig";
import { useRemScale } from "../utils/useRem";
import { LinkButton } from "./linkButton";
import { navigateToModal } from "../navigation/navigationService";

interface IProps {
  dispatch: IDispatch;
  programs: IProgram[];
  programsIndex: IProgramIndexEntry[];
  progress?: IHistoryRecord;
  settings: ISettings;
  customPrograms: IProgram[];
  editProgramId?: string;
  navCommon: INavCommon;
  hasBottomNav?: boolean;
}

export function ChooseProgramView(props: IProps): JSX.Element {
  const [search, setSearch] = useState("");
  const [selectedTab, setSelectedTab] = useState(0);
  const hasCustomPrograms = props.customPrograms.length > 0;
  const remScale = useRemScale();

  useNavOptions({
    navTitle: "Choose a program",
    navRightButtons: [
      <LinkButton
        key="import"
        className="px-2 text-sm no-underline"
        name="import-program"
        onClick={() => navigateToModal("importFromLinkModal")}
      >
        Import
      </LinkButton>,
    ],
  });

  return (
    <View className="flex-1 bg-background-default">
      <View className="px-4 pt-2 pb-2">
        <View className="relative justify-center">
          <View className="absolute z-10 left-3">
            <IconMagnifyingGlass color={Tailwind_semantic().icon.neutralsubtle} size={16} />
          </View>
          <TextInput
            className="w-full py-2 pr-4 border rounded-lg pl-9 border-border-neutral bg-background-default text-text-primary"
            style={{ fontSize: 15 * remScale }}
            placeholder="Search by name"
            placeholderTextColor={Tailwind_semantic().text.secondarysubtle}
            defaultValue=""
            onChangeText={(text) => setSearch(text)}
            data-testid="program-search"
            testID="program-search"
            returnKeyType="search"
          />
        </View>
      </View>
      {hasCustomPrograms ? (
        <>
          <View className="flex-row border-b border-border-neutral">
            {["Yours", "Built-in"].map((label, index) => (
              <FeedbackPressable
                kind="dim"
                accessibilityRole="tab"
                isSelected={selectedTab === index}
                key={label}
                className="items-center flex-1 pb-2"
                onPress={() => setSelectedTab(index)}
                testID={`tab-${label.toLowerCase()}`}
              >
                <Text
                  className={`text-base ${selectedTab === index ? "text-icon-yellow" : ""}`}
                  style={
                    selectedTab === index
                      ? { borderBottomWidth: 2, borderBottomColor: Tailwind_semantic().icon.yellow }
                      : undefined
                  }
                >
                  {label}
                </Text>
              </FeedbackPressable>
            ))}
          </View>
          {selectedTab === 0 ? (
            <CustomProgramsList
              progress={props.progress}
              programs={props.customPrograms}
              settings={props.settings}
              dispatch={props.dispatch}
              search={search}
              programEdits={props.navCommon.programEdits}
            />
          ) : (
            <BuiltinProgramsList
              hasCustomPrograms={hasCustomPrograms}
              programs={props.programs}
              programsIndex={props.programsIndex}
              settings={props.settings}
              dispatch={props.dispatch}
              search={search}
            />
          )}
        </>
      ) : (
        <BuiltinProgramsList
          hasCustomPrograms={false}
          programs={props.programs}
          programsIndex={props.programsIndex}
          settings={props.settings}
          dispatch={props.dispatch}
          search={search}
        />
      )}
      <Footer
        hasBottomNav={props.hasBottomNav}
        onCreate={() => navigateToModal("createProgramModal")}
        onEmpty={() => {
          Program_selectProgramAndGoHome(props.dispatch, emptyProgramId);
        }}
      />
    </View>
  );
}

interface IFooterProps {
  onCreate: () => void;
  onEmpty: () => void;
  hasBottomNav?: boolean;
}

// At the top of the text size range the two-line labels already fill this footer, and the subtitle
// pushes it into the tab bar - it only explains the button above it, so it's the part to drop.
const FOOTER_SUBTITLE_MAX_SCALE = 1.25;

function Footer(props: IFooterProps): JSX.Element {
  const insets = useSafeAreaInsets();
  const remScale = useRemScale();
  return (
    <View
      className="flex-row items-stretch justify-around gap-2 px-2 pt-4 border-t border-border-neutral bg-background-default"
      style={{ paddingBottom: (props.hasBottomNav ? 0 : insets.bottom) + 16 }}
    >
      <Pressable
        className="items-center justify-center flex-1"
        data-testid="create-program"
        testID="create-program"
        onPress={props.onCreate}
      >
        <Text className="text-sm font-semibold text-text-link">Create New Program</Text>
      </Pressable>
      <View style={{ width: 1 }} className="bg-background-subtle" />
      <Pressable
        className="items-center justify-center flex-1"
        data-testid="empty-program"
        testID="empty-program"
        onPress={props.onEmpty}
      >
        <Text className="text-sm font-semibold text-text-link">Go Without Program</Text>
        {remScale <= FOOTER_SUBTITLE_MAX_SCALE && (
          <Text className="text-xs text-gray-500">and build your program along the way</Text>
        )}
      </Pressable>
    </View>
  );
}
