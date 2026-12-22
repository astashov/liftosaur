import { JSX, Fragment, useState } from "react";
import { ButtonIcon } from "./buttonIcon";
import { View, Platform } from "react-native";
import { Text } from "./primitives/text";
import {
  Muscle_getAvailableMuscleGroups,
  Muscle_getHiddenMuscleGroups,
  Muscle_getMuscleGroupName,
  Muscle_isBuiltInMuscleGroup,
  Muscle_getMusclesFromScreenMuscle,
} from "../models/muscle";
import { IMuscle, IScreenMuscle, ISettings } from "../types";
import { CollectionUtils_sort, CollectionUtils_remove } from "../utils/collection";
import { IconEdit2 } from "./icons/iconEdit2";
import { IconEyeClosed } from "./icons/iconEyeClosed";
import { IconTrash } from "./icons/iconTrash";
import { LinkButton } from "./linkButton";
import { MenuItemWrapper } from "./menuItem";
import { MuscleGroupImage } from "./muscleGroupImage";
import { BottomSheetMuscleGroupMusclePicker } from "./bottomSheetMuscleGroupMusclePicker";
import { BottomSheetOrModal } from "./bottomSheetOrModal";
import { TextInputModalContent } from "./textInputModalContent";
import { StringUtils_dashcase } from "../utils/string";
import { useModal } from "../navigation/ModalStateContext";
import { getNavigationRef } from "../navigation/navUtils";

interface IProps {
  settings: ISettings;
  useInlineModals?: boolean;
  onCreate: (name: string) => void;
  onDelete: (muscleGroup: IScreenMuscle) => void;
  onUpdate?: (muscleGroup: IScreenMuscle, muscles: IMuscle[]) => void;
  onRestore: (muscleGroup: IScreenMuscle) => void;
}

export function MuscleGroupsContent(props: IProps): JSX.Element {
  const visibleMuscleGroups = Muscle_getAvailableMuscleGroups(props.settings);
  const hiddenMuscleGroups = Muscle_getHiddenMuscleGroups(props.settings);
  const [showMusclePicker, setShowMusclePicker] = useState<IScreenMuscle | undefined>(undefined);
  const [showNewGroupInput, setShowNewGroupInput] = useState(false);

  const openTextInput = useModal("textInputModal", (name) => {
    const trimmed = name.trim();
    if (trimmed) {
      props.onCreate(trimmed);
    }
  });

  const newGroupInputData = {
    title: "Enter new group name",
    inputLabel: "Name",
    placeholder: "My Group Name",
    submitLabel: "Add",
    dataCyPrefix: "modal-new-muscle-group",
  };

  const handleAddMuscleGroup = (): void => {
    // Outside the app there is no ModalStateProvider, so `openTextInput` dispatches into a noop
    if (props.useInlineModals) {
      setShowNewGroupInput(true);
    } else {
      openTextInput(newGroupInputData);
    }
  };

  return (
    <View>
      {visibleMuscleGroups.map((muscleGroup) => {
        const muscleGroupName = Muscle_getMuscleGroupName(muscleGroup, props.settings);
        const muscleGroupSlug = StringUtils_dashcase(muscleGroupName);
        const isBuiltin = Muscle_isBuiltInMuscleGroup(muscleGroup);
        return (
          <MenuItemWrapper key={muscleGroup} name={`muscle-group-${muscleGroup}`}>
            <View className="flex-row items-center gap-4">
              <View className="w-scaled-12">
                <MuscleGroupImage muscleGroup={muscleGroup} settings={props.settings} size={48} />
              </View>
              <View className="flex-1 py-2">
                <Text className="text-base font-bold">{muscleGroupName}</Text>
                <Text className="text-xs text-text-secondary">
                  {CollectionUtils_sort(Muscle_getMusclesFromScreenMuscle(muscleGroup, props.settings), (a, b) =>
                    a.localeCompare(b)
                  ).join(", ")}
                </Text>
              </View>
              <View className="flex-row">
                <ButtonIcon
                  name="muscle-groups-content-edit2"
                  testID={`edit-muscle-group-${muscleGroupSlug}`}
                  accessibilityLabel="Edit"
                  className="p-2"
                  onPress={() => {
                    if (props.useInlineModals) {
                      setShowMusclePicker(muscleGroup);
                    } else {
                      getNavigationRef().then(({ navigationRef: ref }) =>
                        ref.navigate("muscleGroupMusclePickerModal", { muscleGroup })
                      );
                    }
                  }}
                >
                  <IconEdit2 />
                </ButtonIcon>
                <ButtonIcon
                  name="muscle-groups-content-eye-closed"
                  testID={`delete-muscle-group-${muscleGroupSlug}`}
                  accessibilityLabel={isBuiltin ? "Hide" : "Delete"}
                  className="p-2"
                  onPress={() => {
                    props.onDelete(muscleGroup);
                  }}
                >
                  {isBuiltin ? <IconEyeClosed /> : <IconTrash />}
                </ButtonIcon>
              </View>
            </View>
          </MenuItemWrapper>
        );
      })}
      <View className="pb-8">
        <LinkButton
          name="add-muscle-group"
          data-testid="add-muscle-group"
          testID="add-muscle-group"
          className="text-sm"
          onClick={handleAddMuscleGroup}
        >
          Add custom muscle group
        </LinkButton>
      </View>
      {hiddenMuscleGroups.length > 0 && (
        <View className="flex-row flex-wrap pb-6">
          <Text className="text-xs text-text-secondary">Unhide muscle groups: </Text>
          {hiddenMuscleGroups.map((muscleGroup, i) => {
            const muscleGroupName = Muscle_getMuscleGroupName(muscleGroup, props.settings);
            const muscleGroupSlug = StringUtils_dashcase(muscleGroupName);
            return (
              <Fragment key={muscleGroup}>
                {i !== 0 ? <Text className="text-xs text-text-secondary">, </Text> : null}
                <LinkButton
                  data-testid={`unhide-muscle-group-${muscleGroupSlug}`}
                  testID={`unhide-muscle-group-${muscleGroupSlug}`}
                  name="unhide-muscle-group"
                  className="text-xs"
                  onClick={() => props.onRestore(muscleGroup)}
                >
                  {muscleGroupName}
                </LinkButton>
              </Fragment>
            );
          })}
        </View>
      )}
      {props.useInlineModals && showMusclePicker && Platform.OS === "web" && (
        <BottomSheetMuscleGroupMusclePicker
          settings={props.settings}
          muscleGroup={showMusclePicker}
          onClose={() => setShowMusclePicker(undefined)}
          onSelect={(muscle) => {
            const existingMuscles = Muscle_getMusclesFromScreenMuscle(showMusclePicker, props.settings);
            const newMuscles = existingMuscles.includes(muscle)
              ? CollectionUtils_remove(existingMuscles, muscle)
              : [...existingMuscles, muscle];
            props.onUpdate?.(showMusclePicker, newMuscles);
          }}
        />
      )}
      {props.useInlineModals && showNewGroupInput && Platform.OS === "web" && (
        <BottomSheetOrModal
          shouldShowClose={true}
          onClose={() => setShowNewGroupInput(false)}
          isHidden={false}
          zIndex={70}
        >
          <div className="px-gutter py-2">
            <TextInputModalContent
              data={newGroupInputData}
              onClose={() => setShowNewGroupInput(false)}
              onSubmit={(name) => {
                setShowNewGroupInput(false);
                props.onCreate(name);
              }}
            />
          </div>
        </BottomSheetOrModal>
      )}
    </View>
  );
}
