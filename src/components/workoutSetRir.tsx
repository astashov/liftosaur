import type { JSX } from "react";
import { View } from "react-native";
import type { LensBuilder } from "lens-shmens";
import { IDispatch } from "../ducks/types";
import { Effort_convert, Effort_rate, Effort_rirChoices, Effort_rirLabel } from "../models/effort";
import { updateProgress } from "../models/state";
import { IHistoryRecord, ISet } from "../types";
import { useTrackClick } from "../utils/clickTracking";
import { Haptics_play } from "../utils/haptics";
import { Tailwind_semantic } from "../utils/tailwindConfig";
import { IconRir } from "./icons/iconRir";
import { FeedbackPressable } from "./primitives/feedbackPressable";
import { Text } from "./primitives/text";

interface IWorkoutSetRirStripProps {
  set: ISet;
  lbSet: LensBuilder<IHistoryRecord, ISet, {}>;
  dispatch: IDispatch;
}

export function WorkoutSetRirStrip(props: IWorkoutSetRirStripProps): JSX.Element {
  const { set, lbSet, dispatch } = props;
  const trackClick = useTrackClick();
  const selected = set.completedRpe != null ? Effort_rirLabel(set.completedRpe) : undefined;
  return (
    <View className="flex-row items-center pb-1 pr-3" testID="rir-strip" data-testid="rir-strip">
      <Text className="mr-1 text-xs text-text-secondary">RIR</Text>
      {Effort_rirChoices.map((rir) => {
        const rpe = Effort_convert(rir, "rir");
        const label = Effort_rirLabel(rpe);
        const isSelected = label === selected;
        return (
          <FeedbackPressable
            key={rir}
            kind="scale"
            className="items-center justify-center flex-1 h-scaled-11 rounded-lg"
            style={{ backgroundColor: isSelected ? Tailwind_semantic().background.default : "transparent" }}
            testID={`rir-${rir}`}
            accessibilityLabel={`${label} reps in reserve`}
            isSelected={isSelected}
            onPress={() => {
              trackClick("workout-set-rir");
              Haptics_play("selection");
              updateProgress(dispatch, [lbSet.recordModify((s) => Effort_rate(s, rpe))], "rate-rir");
            }}
          >
            <IconRir rpe={rpe} size={28} />
          </FeedbackPressable>
        );
      })}
    </View>
  );
}

const VALUE_HIT_SLOP = { top: 12, bottom: 12, left: 8, right: 8 };

export function WorkoutSetRirValue(props: { rpe: number; onPress?: () => void }): JSX.Element {
  return (
    <FeedbackPressable
      kind="scale"
      testID="rir-value"
      accessibilityLabel={`${Effort_rirLabel(props.rpe)} reps in reserve`}
      hitSlop={VALUE_HIT_SLOP}
      disabled={props.onPress == null}
      onPress={props.onPress}
    >
      <IconRir rpe={props.rpe} />
    </FeedbackPressable>
  );
}
