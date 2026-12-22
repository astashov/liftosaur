import { JSX, memo, useCallback, useMemo } from "react";
import { ButtonIcon } from "./buttonIcon";
import { View, Pressable } from "react-native";
import { LegendList } from "@legendapp/list";
import { Text } from "./primitives/text";
import { IDispatch } from "../ducks/types";
import { IEquipment, IHistoryRecord, IProgram, ISettings } from "../types";
import { IExercise, Exercise_find, Exercise_toKey, equipmentName } from "../models/exercise";
import { ExerciseImageUtils_exists } from "../models/exerciseImage";
import {
  Program_evaluate,
  Program_getAllUsedProgramExercises,
  Program_dayAverageTimeMs,
  Program_editAction,
  Program_selectProgramAndGoHome,
  Program_daysRange,
  Program_exerciseRange,
} from "../models/program";
import { CollectionUtils_sort, CollectionUtils_nonnull } from "../utils/collection";
import { ObjectUtils_values } from "../utils/object";
import { StringUtils_pluralize } from "../utils/string";
import { Tailwind_colors } from "../utils/tailwindConfig";
import { ExerciseImage } from "./exerciseImage";
import { IconCalendarSmall } from "./icons/iconCalendarSmall";
import { IconKettlebellSmall } from "./icons/iconKettlebellSmall";
import { IconWatch } from "./icons/iconWatch";
import { TimeUtils_formatHHMM } from "../utils/time";
import { Dialog_alert, Dialog_confirm } from "../utils/dialog";
import { IconEditSquare } from "./icons/iconEditSquare";
import { IconTrash } from "./icons/iconTrash";
import { EditProgram_deleteProgram } from "../models/editProgram";
import { useTimedMemo } from "../utils/useTimedMemo";
import { usePerfScrollMarkers } from "../utils/usePerfScrollMarkers";
import { Equipment_currentEquipment } from "../models/equipment";
import { useRemScale } from "../utils/useRem";
import { SocialState_programEditLine } from "../models/socialState";
import { IProgramEditsResponse } from "../models/friendProgram";
import { Thunk_pushScreen } from "../ducks/thunks";

interface IProps {
  programs: IProgram[];
  progress?: IHistoryRecord;
  settings: ISettings;
  dispatch: IDispatch;
  search?: string;
  programEdits?: IProgramEditsResponse;
}

export function CustomProgramsList(props: IProps): JSX.Element {
  const searchLower = (props.search || "").toLowerCase();
  const sortedPrograms = useTimedMemo(
    "customPrograms.sorted",
    () => CollectionUtils_sort(props.programs, (a, b) => a.name.localeCompare(b.name)),
    [props.programs]
  );
  const programs = useTimedMemo(
    "customPrograms.filtered",
    () => (searchLower ? sortedPrograms.filter((p) => p.name.toLowerCase().includes(searchLower)) : sortedPrograms),
    [sortedPrograms, searchLower]
  );

  const { settings, progress, dispatch, programEdits } = props;
  const renderItem = useCallback(
    ({ item }: { item: IProgram }) => (
      <CustomProgram
        programs={sortedPrograms}
        settings={settings}
        progress={progress}
        program={item}
        dispatch={dispatch}
        programEdits={programEdits}
      />
    ),
    [sortedPrograms, settings, progress, dispatch, programEdits]
  );

  const keyExtractor = useCallback((item: IProgram) => item.id, []);
  const scrollMarkers = usePerfScrollMarkers("CustomProgramsList");
  const remScale = useRemScale();

  return (
    <LegendList
      style={{ flex: 1 }}
      data={programs}
      extraData={programEdits}
      renderItem={renderItem}
      keyExtractor={keyExtractor}
      // LegendList never grows totalSize past the items it has measured, so an estimate below the
      // real average makes the tail of the list unreachable - it must err on the high side.
      estimatedItemSize={240 * remScale}
      contentContainerStyle={{ paddingHorizontal: 16 }}
      onScrollBeginDrag={scrollMarkers.onScrollBeginDrag}
      onScrollEndDrag={scrollMarkers.onScrollEndDrag}
      onMomentumScrollEnd={scrollMarkers.onMomentumScrollEnd}
    />
  );
}

interface ICustomProgramProps {
  programs: IProgram[];
  program: IProgram;
  progress?: IHistoryRecord;
  editProgramId?: string;
  settings: ISettings;
  dispatch: IDispatch;
  programEdits?: IProgramEditsResponse;
}

const CustomProgram = memo(function CustomProgram(props: ICustomProgramProps): JSX.Element {
  const { program, settings, programEdits } = props;
  const friendEditLine = useMemo(
    () => SocialState_programEditLine(programEdits, program.id, Date.now()),
    [programEdits, program.id]
  );
  const aggregates = useTimedMemo(
    "customPrograms.row",
    () => {
      const exerciseObj: Partial<Record<string, IExercise>> = {};
      const equipmentSet: Set<IEquipment | undefined> = new Set();
      const evaluatedProgram = Program_evaluate(program, settings);
      const allExercises = Program_getAllUsedProgramExercises(evaluatedProgram);
      for (const ex of allExercises) {
        const exercise = Exercise_find(ex.exerciseType, settings.exercises);
        if (exercise) {
          exerciseObj[Exercise_toKey(ex.exerciseType)] = exercise;
          if (exercise.equipment !== "bodyweight") {
            equipmentSet.add(exercise.equipment);
          }
        }
      }
      const exercises = CollectionUtils_nonnull(ObjectUtils_values(exerciseObj));
      const allEquipment = Equipment_currentEquipment(settings);
      const equipment = CollectionUtils_nonnull(Array.from(equipmentSet)).map((e) => equipmentName(e, allEquipment));
      const time = Program_dayAverageTimeMs(evaluatedProgram, settings);
      const formattedTime = time > 0 ? TimeUtils_formatHHMM(time) : undefined;
      const visibleExercises = exercises.filter((e) => ExerciseImageUtils_exists(e, "small"));
      return { evaluatedProgram, exercises, equipment, formattedTime, visibleExercises };
    },
    [program, settings]
  );
  const { evaluatedProgram, equipment, formattedTime, visibleExercises } = aggregates;

  return (
    <View className="relative">
      <View
        className="absolute z-10 flex-row items-center gap-1 px-2 py-1 border rounded-full bg-background-subtle border-border-neutral"
        style={{ right: -12, top: 8 }}
      >
        <ButtonIcon
          name="custom-program-edit"
          testID="custom-program-edit"
          accessibilityLabel="Edit"
          className="px-2 py-1"
          onPress={() => {
            if (props.editProgramId == null || props.editProgramId !== props.program.id) {
              Program_editAction(props.dispatch, props.program);
            } else {
              Dialog_alert("You cannot edit the program while that program's workout is in progress");
            }
          }}
        >
          <IconEditSquare />
        </ButtonIcon>
        <ButtonIcon
          name="custom-program-delete"
          testID="custom-program-delete"
          accessibilityLabel="Delete"
          className="px-2 py-1"
          onPress={async () => {
            if (props.progress == null || props.progress.programId !== props.program.id) {
              if (await Dialog_confirm("Are you sure you want to delete this program?")) {
                EditProgram_deleteProgram(props.dispatch, props.program, props.programs);
              }
            } else {
              Dialog_alert("You cannot delete the program while that program's workout is in progress");
            }
          }}
        >
          <IconTrash />
        </ButtonIcon>
      </View>
      <Pressable
        className="flex-row items-center w-full p-3 mt-8 mb-4 border rounded-lg bg-background-cardyellow border-border-cardyellow"
        data-testid="program-list-choose-program"
        testID="program-list-choose-program"
        onPress={() => {
          if (props.program.planner == null) {
            Dialog_alert("Old-style programs are not supported anymore");
          } else {
            Program_selectProgramAndGoHome(props.dispatch, props.program.id);
          }
        }}
      >
        <View className="flex-1">
          <View className="flex-row items-center">
            <Text className="flex-1 mr-2 text-base font-bold">{props.program.name}</Text>
            {formattedTime && (
              <View className="flex-row items-center">
                <IconWatch />
                <Text className="pl-1 text-sm">{formattedTime}h</Text>
              </View>
            )}
          </View>
          {friendEditLine && (
            <Pressable
              className="flex-row items-center pt-1"
              testID={`program-friend-edits-${props.program.id}`}
              onPress={() => props.dispatch(Thunk_pushScreen("programEdits", { programId: props.program.id }))}
            >
              {friendEditLine.isUnseen && <View className="w-2 h-2 mr-1 rounded-full bg-background-error" />}
              <Text className="text-xs text-text-link">{friendEditLine.text} ›</Text>
            </Pressable>
          )}
          <View className="flex-row flex-wrap py-3">
            {visibleExercises.map((e) => (
              <ExerciseImage
                key={Exercise_toKey(e)}
                settings={props.settings}
                exerciseType={e}
                size="small"
                className="w-scaled-6 mr-1"
              />
            ))}
          </View>
          <View className="flex-row items-center mb-1">
            <IconCalendarSmall color={Tailwind_colors().lightgray[600]} className="mr-1" />
            <Text className="text-xs text-text-secondary">
              {evaluatedProgram.weeks.length > 1 &&
                `${evaluatedProgram.weeks.length} ${StringUtils_pluralize("week", evaluatedProgram.weeks.length)}, `}
              {Program_daysRange(evaluatedProgram)}, {Program_exerciseRange(evaluatedProgram)}
            </Text>
          </View>
          <View className="flex-row items-center">
            <IconKettlebellSmall color={Tailwind_colors().lightgray[600]} className="mr-1" />
            <Text className="text-xs text-text-secondary">{equipment.join(", ")}</Text>
          </View>
        </View>
      </Pressable>
    </View>
  );
});
