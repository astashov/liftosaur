import type { JSX } from "react";
import { View, Pressable } from "react-native";
import Animated, { LayoutAnimationConfig } from "react-native-reanimated";
import { FeedbackPressable } from "./primitives/feedbackPressable";
import { MotionPresets_layout } from "../utils/motionPresets";
import { Text } from "./primitives/text";
import { IDispatch } from "../ducks/types";
import {
  ISettings,
  ISet,
  IExerciseType,
  ISubscription,
  IProgramState,
  IHistoryRecord,
  ITargetType,
  IHistoryEntry,
  IStats,
  IProgressMode,
} from "../types";
import { IPrevExerciseData } from "../models/history";
import { IWorkoutExpandedSet } from "../utils/workoutSetExpansion";
import { WorkoutSetPrevious_lines } from "../utils/workoutSetPrevious";
import { WorkoutHints_isLearned } from "../utils/workoutHints";
import { IPlannerProgramExercise } from "../pages/planner/models/types";
import { updateProgress } from "../models/state";
import { lb, LensBuilder } from "lens-shmens";
import { WorkoutExerciseSet, computeSetColumnWidths } from "./workoutExerciseSet";
import { Reps_isFinishedSet, Reps_addSet } from "../models/set";
import { WarmupScheme_addSet } from "../models/warmupScheme";
import { n } from "../utils/math";
import { TimeUtils_formatMMSS } from "../utils/time";
import { IconPlus2 } from "./icons/iconPlus2";
import { Tailwind_colors } from "../utils/tailwindConfig";
import { IByExercise } from "../pages/planner/plannerEvaluator";
import { WorkoutExerciseUtils_getBgColor100 } from "../utils/workoutExerciseUtils";
import { Equipment_getUnitOrDefaultForExerciseType } from "../models/equipment";
import { IconSwapSmall } from "./icons/iconSwapSmall";
import { ProgressStateChanges, ProgressStateChangesView } from "./progressStateChanges";
import { IEvaluatedProgram } from "../models/program";
import { Exercise_getIsUnilateral } from "../models/exercise";
import { memo, useCallback, useMemo } from "react";
import { IWeightDeviation, WeightDeviation_hint } from "../models/weightDeviation";
import { WeightDeviationLine } from "./weightDeviationLine";
import { usePerfRenderCount } from "../utils/usePerfRenderCount";
import { useTrackClick } from "../utils/clickTracking";
import { useRem } from "../utils/useRem";
import { LiftoscriptPrint_lines } from "../liftoscriptPrint";

interface IWorkoutExerciseAllSets {
  day: number;
  isCurrentProgress: boolean;
  isPlayground: boolean;
  exerciseType: IExerciseType;
  lbWarmupSets: LensBuilder<IHistoryRecord, ISet[], {}>;
  lbSets: LensBuilder<IHistoryRecord, ISet[], {}>;
  entry: IHistoryEntry;
  entryIndex: number;
  lastSets?: ISet[];
  lastWarmupSets?: ISet[];
  helps?: string[];
  stats: IStats;
  expansion?: IWorkoutExerciseSetsExpansion;
  onTargetClick?: () => void;
  subscription?: ISubscription;
  userPromptedStateVars?: IProgramState;
  startTime: number;
  program?: IEvaluatedProgram;
  programExercise?: IPlannerProgramExercise;
  otherStates?: IByExercise<IProgramState>;
  settings: ISettings;
  dispatch: IDispatch;
  onUpdateProgramWeight?: (programExerciseId: string, deviation: IWeightDeviation) => void;
}

export interface IWorkoutExerciseSetsExpansion {
  expanded: IWorkoutExpandedSet | undefined;
  onToggle: (mode: IProgressMode, setIndex: number) => void;
  onComplete: (mode: IProgressMode, setIndex: number) => void;
  prevData: IPrevExerciseData | undefined;
  isMultiweek: boolean;
  onMenuOpenChange: (isOpen: boolean) => void;
}

function getTargetColumnLabel(targetType: ITargetType): string {
  switch (targetType) {
    case "target":
      return "Target";
    case "lasttime":
      return "Previous Set";
    case "platescalculator":
      return "Plates";
    case "e1rm":
      return "e1RM";
  }
}

function WorkoutExerciseAllSetsInner(props: IWorkoutExerciseAllSets): JSX.Element {
  usePerfRenderCount("WorkoutExerciseAllSets");
  const warmupSets = props.entry.warmupSets;
  const sets = props.entry.sets;
  const buttonBgColor = WorkoutExerciseUtils_getBgColor100(sets, false);
  const nextSetIndex = [...warmupSets, ...sets].findIndex((s) => !Reps_isFinishedSet(s));
  const exerciseUnit =
    sets[0]?.completedWeight?.unit ??
    sets[0]?.weight?.unit ??
    warmupSets[0]?.completedWeight?.unit ??
    warmupSets[0]?.weight?.unit ??
    Equipment_getUnitOrDefaultForExerciseType(props.settings, props.exerciseType);
  const targetLabel = getTargetColumnLabel(props.settings.workoutSettings.targetType);
  const lbEntry = useMemo(() => lb<IHistoryRecord>().p("entries").i(props.entryIndex), [props.entryIndex]);
  const deviation = useMemo(
    () =>
      props.onUpdateProgramWeight != null
        ? WeightDeviation_hint(props.entry, props.programExercise, props.settings)
        : undefined,
    [props.onUpdateProgramWeight, props.entry, props.programExercise, props.settings]
  );
  const onUpdateProgramWeight = props.onUpdateProgramWeight;
  const programExerciseId = props.entry.programExerciseId;
  const deviationLine = useMemo(
    () =>
      deviation != null && onUpdateProgramWeight != null && programExerciseId != null ? (
        <WeightDeviationLine
          deviation={deviation}
          onPress={() => onUpdateProgramWeight(programExerciseId, deviation)}
        />
      ) : undefined,
    [deviation, onUpdateProgramWeight, programExerciseId]
  );
  const isUnilateral = Exercise_getIsUnilateral(props.exerciseType, props.settings);
  const remValue = useRem();
  const rpeLabel = useMemo(() => {
    const allSets = [...sets, ...warmupSets];
    let longest = "";
    for (const s of allSets) {
      if (s.completedRpe != null) {
        const label = `@${n(s.completedRpe)}`;
        if (label.length > longest.length) {
          longest = label;
        }
      }
      if (s.completedSetTimer != null) {
        const label = TimeUtils_formatMMSS(s.completedSetTimer * 1000);
        if (label.length > longest.length) {
          longest = label;
        }
      }
    }
    return longest;
  }, [sets, warmupSets]);
  const rpeColumnLabel = useMemo(() => {
    const allSets = [...sets, ...warmupSets];
    const hasRpe = allSets.some((s) => s.completedRpe != null);
    const hasTime = allSets.some((s) => s.completedSetTimer != null);
    if (hasRpe && hasTime) {
      return "RPE/Time";
    }
    return hasTime ? "Time" : "RPE";
  }, [sets, warmupSets]);
  // The column must fit both the recorded values and its header, so size it by whichever is wider.
  const rpeColumnWidthLabel =
    rpeLabel.length === 0 ? "" : rpeLabel.length >= rpeColumnLabel.length ? rpeLabel : rpeColumnLabel;
  const hasTime = rpeColumnLabel.indexOf("Time") >= 0;
  const columnWidths = useMemo(() => {
    const widths = computeSetColumnWidths(remValue, isUnilateral, rpeColumnWidthLabel);
    // Time values (mm:ss) and the tap target read better with a touch more room than RPE.
    return hasTime ? { ...widths, rpe: widths.rpe + Math.round(0.75 * remValue) } : widths;
  }, [remValue, isUnilateral, rpeColumnWidthLabel, hasTime]);
  const lbWarmupSetByIndex = useMemo(
    () => warmupSets.map((_, i) => props.lbWarmupSets.i(i)),
    [props.lbWarmupSets, warmupSets.length]
  );
  const lbSetByIndex = useMemo(() => sets.map((_, i) => props.lbSets.i(i)), [props.lbSets, sets.length]);

  const { dispatch, lbWarmupSets, lbSets, lastSets, exerciseType, settings, expansion } = props;
  const trackClick = useTrackClick();
  const helps = props.helps ?? [];
  const showTargetHint = expansion != null && !WorkoutHints_isLearned(helps, "workout-target-switch");
  const showExpandHint = expansion != null && !WorkoutHints_isLearned(helps, "workout-set-expand");
  const expanded = expansion?.expanded;
  const expandedSet =
    expanded != null ? (expanded.mode === "warmup" ? warmupSets : sets)[expanded.setIndex] : undefined;
  const isLastInColumn = settings.workoutSettings.targetType === "lasttime";
  const previousLines = useMemo(
    () =>
      expansion && expanded && expandedSet
        ? WorkoutSetPrevious_lines(
            expanded.mode,
            expanded.setIndex,
            expandedSet,
            expansion.prevData,
            expansion.isMultiweek,
            isLastInColumn
          )
        : undefined,
    [expansion, expanded, expandedSet, isLastInColumn]
  );
  const onAddWarmupSet = useCallback(() => {
    trackClick("workout-add-warmup-set");
    updateProgress(
      dispatch,
      [lbWarmupSets.recordModify((s) => WarmupScheme_addSet(s, exerciseType, settings))],
      "add-warmupset"
    );
  }, [dispatch, exerciseType, lbWarmupSets, settings, trackClick]);
  const onAddSet = useCallback(() => {
    trackClick("workout-add-set");
    const unilateral = Exercise_getIsUnilateral(exerciseType, settings);
    const unit = Equipment_getUnitOrDefaultForExerciseType(settings, exerciseType);
    updateProgress(
      dispatch,
      [lbSets.recordModify((s) => Reps_addSet(s, unilateral, lastSets?.[lastSets.length - 1], false, unit))],
      "add-set"
    );
  }, [dispatch, exerciseType, lbSets, lastSets, settings, trackClick]);

  const onSuppressProgress = useCallback(
    (isSuppressed: boolean) => {
      updateProgress(
        dispatch,
        lbEntry.recordModify((e) => ({ ...e, isSuppressed })),
        "suppress"
      );
    },
    [dispatch, lbEntry]
  );

  return (
    <View className="overflow-hidden">
      {props.onTargetClick && showTargetHint && (
        <Text className="px-4 pb-1 text-xs text-text-secondary" testID="workout-target-hint">
          Tap "{targetLabel}" to switch values
        </Text>
      )}
      <View className="flex-row items-center pb-1 border-b border-border-neutral">
        <View className="items-center" style={{ width: columnWidths.set }}>
          <Text className="text-xs text-text-secondary">Set</Text>
        </View>
        <View className="flex-1 flex-row">
          <Pressable onPress={props.onTargetClick} className="flex-row items-center py-2 pr-4 -my-2" hitSlop={8}>
            {targetLabel ? (
              <Text className={`mr-1 text-xs text-text-secondary ${props.onTargetClick ? "underline" : ""}`}>
                {targetLabel}
              </Text>
            ) : null}
            {props.onTargetClick && <IconSwapSmall size={12} color={Tailwind_colors().lightgray[600]} />}
          </Pressable>
        </View>
        <View className="items-center" style={{ width: columnWidths.reps }}>
          <Text className="text-xs text-text-secondary">Reps</Text>
        </View>
        <View style={{ width: columnWidths.separator }} />
        <View className="items-center" style={{ width: columnWidths.weight }}>
          <Text className="text-xs text-text-secondary">{exerciseUnit}</Text>
        </View>
        {columnWidths.rpe > 0 ? (
          <View className="items-center ml-1" style={{ width: columnWidths.rpe }}>
            <Text numberOfLines={1} className="text-xs text-center text-text-secondary">
              {rpeColumnLabel}
            </Text>
          </View>
        ) : null}
        <View style={{ width: columnWidths.check }} />
      </View>

      <View>
        <LayoutAnimationConfig skipEntering>
          {warmupSets.map((set, i) => (
            <WorkoutExerciseSet
              isCurrentProgress={props.isCurrentProgress}
              isPlayground={props.isPlayground}
              type="warmup"
              key={`warmup-${set.id}`}
              day={props.day}
              exerciseType={props.exerciseType}
              programExercise={props.programExercise}
              otherStates={props.otherStates}
              lastSet={props.lastWarmupSets?.[i]}
              subscription={props.subscription}
              lbSets={props.lbWarmupSets}
              lbSet={lbWarmupSetByIndex[i]}
              set={set}
              entryIndex={props.entryIndex}
              isNext={nextSetIndex === i}
              isExpanded={expanded?.mode === "warmup" && expanded.setIndex === i}
              onToggleExpand={expansion?.onToggle}
              onCompleteExpansion={expansion?.onComplete}
              previousLines={expanded?.mode === "warmup" && expanded.setIndex === i ? previousLines : undefined}
              onMenuOpenChange={expansion?.onMenuOpenChange}
              setIndex={i}
              columnWidths={columnWidths}
              settings={props.settings}
              dispatch={props.dispatch}
            />
          ))}
          {sets.map((set, i) => (
            <WorkoutExerciseSet
              key={`workout-${set.id}`}
              isPlayground={props.isPlayground}
              isCurrentProgress={props.isCurrentProgress}
              type="workout"
              footer={deviation?.setIndex === i ? deviationLine : undefined}
              isExpanded={expanded?.mode === "workout" && expanded.setIndex === i}
              onToggleExpand={expansion?.onToggle}
              onCompleteExpansion={expansion?.onComplete}
              previousLines={expanded?.mode === "workout" && expanded.setIndex === i ? previousLines : undefined}
              onMenuOpenChange={expansion?.onMenuOpenChange}
              isNext={nextSetIndex - warmupSets.length === i}
              programExercise={props.programExercise}
              day={props.day}
              otherStates={props.otherStates}
              exerciseType={props.exerciseType}
              lastSet={props.lastSets?.[i]}
              subscription={props.subscription}
              lbSets={props.lbSets}
              lbSet={lbSetByIndex[i]}
              set={set}
              entryIndex={props.entryIndex}
              setIndex={i}
              columnWidths={columnWidths}
              settings={props.settings}
              dispatch={props.dispatch}
            />
          ))}
        </LayoutAnimationConfig>
      </View>
      <Animated.View layout={MotionPresets_layout}>
        {showExpandHint && (
          <Text className="px-4 pt-1 text-xs text-text-secondary" testID="workout-expand-hint">
            Tap a set to expand or collapse it
          </Text>
        )}

        {props.programExercise && props.program ? (
          <View className="mx-4 mt-2">
            <ProgressStateChanges
              entry={props.entry}
              settings={props.settings}
              dayData={props.programExercise.dayData}
              programExercise={props.programExercise}
              stats={props.stats}
              program={props.program}
              userPromptedStateVars={props.userPromptedStateVars}
              startTime={props.startTime}
              onSuppressProgress={onSuppressProgress}
            />
          </View>
        ) : (
          props.entry.progressSnapshot && (
            <View className="mx-4 mt-2">
              <ProgressStateChangesView
                diffState={props.entry.progressSnapshot.diffState}
                diffVars={props.entry.progressSnapshot.diffVars}
                prints={LiftoscriptPrint_lines(
                  props.entry.progressSnapshot.printLines,
                  props.entry.progressSnapshot.prints
                )}
                updatePrints={LiftoscriptPrint_lines(
                  props.entry.progressSnapshot.updatePrintLines,
                  props.entry.progressSnapshot.updatePrints
                )}
                isSuppressed={props.entry.isSuppressed}
              />
            </View>
          )
        )}

        <View className="flex-row gap-2 px-4 mt-1 mb-2">
          <View className="flex-1">
            <FeedbackPressable
              kind="dim"
              className={`${buttonBgColor} w-full py-2 rounded-md flex-row items-center justify-center`}
              testID="add-warmup-set"
              accessibilityLabel="Add Warmup Set"
              onPress={onAddWarmupSet}
            >
              <IconPlus2 size={10} color={Tailwind_colors().blue[400]} />
              <Text className="ml-2 text-xs font-semibold text-text-link">Add Warmup Set</Text>
            </FeedbackPressable>
          </View>
          <View className="flex-1">
            <FeedbackPressable
              kind="dim"
              className={`${buttonBgColor} w-full py-2 rounded-md flex-row items-center justify-center`}
              testID="add-workout-set"
              accessibilityLabel="Add Set"
              onPress={onAddSet}
            >
              <IconPlus2 size={10} color={Tailwind_colors().blue[400]} />
              <Text className="ml-2 text-xs font-semibold text-text-link">Add Set</Text>
            </FeedbackPressable>
          </View>
        </View>
      </Animated.View>
    </View>
  );
}

export const WorkoutExerciseAllSets = memo(WorkoutExerciseAllSetsInner);
