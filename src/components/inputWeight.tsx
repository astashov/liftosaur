import { JSX, useEffect, useState } from "react";
import { ButtonIcon } from "./buttonIcon";
import { View, Platform } from "react-native";
import { FeedbackPressable } from "./primitives/feedbackPressable";
import { Haptics_play } from "../utils/haptics";
import { TextInput } from "./primitives/textInput";
import { Text } from "./primitives/text";
import { Weight_buildPct, Weight_build, Weight_decrement, Weight_increment } from "../models/weight";
import { IExerciseType, IPercentage, ISettings, IUnit, IWeight } from "../types";
import { IconCalculator } from "./icons/iconCalculator";
import { useModal } from "../navigation/ModalStateContext";
import { StringUtils_dashcase } from "../utils/string";
import { MathUtils_normalizeNumStr } from "../utils/math";
import { InputWeightUnit } from "./inputWeightUnit";

interface IInputWeightProps {
  value: IWeight | IPercentage;
  label?: string;
  exerciseType?: IExerciseType;
  units?: (IUnit | "%")[];
  settings: ISettings;
  "data-testid"?: string;
  testID?: string;
  size?: "md" | "lg";
  onUpdate: (weight: IWeight | IPercentage) => void;
}

export function InputWeight(props: IInputWeightProps): JSX.Element {
  const isLarge = props.size === "lg";
  const buttonCn = `items-center justify-center ${isLarge ? "w-scaled-14 h-scaled-14" : "w-scaled-10 h-scaled-10"} border rounded-lg bg-background-purpledark border-border-neutral`;
  const signCn = isLarge ? "text-3xl font-bold leading-none" : "text-xl font-bold leading-none";
  const [text, setText] = useState(String(props.value.value));
  const [unit, setUnit] = useState<IUnit | "%">(props.value.unit);
  const testId = props.testID || `input-${StringUtils_dashcase(props.label || "")}`;
  const availableUnits = props.units ?? (["kg", "lb", "%"] as const);

  useEffect(() => {
    const parsed = Number(text);
    if (isNaN(parsed) || parsed !== props.value.value) {
      setText(String(props.value.value));
    }
    setUnit(props.value.unit);
  }, [props.value.value, props.value.unit]);

  function buildWeight(v: number, u: IUnit | "%"): IWeight | IPercentage {
    return u === "%" ? Weight_buildPct(v) : Weight_build(v, u);
  }

  function getValue(): IWeight | IPercentage | undefined {
    const v = Number(text);
    if (isNaN(v)) {
      return undefined;
    }
    return buildWeight(v, unit);
  }

  const openCalculator = useModal("repMaxCalculatorModal", (weightValue) => {
    if (weightValue != null && unit !== "%") {
      const w = Weight_build(weightValue, unit as IUnit);
      setText(String(w.value));
      props.onUpdate(w);
    }
  });

  return (
    <View className="w-full">
      {props.label && (
        <Text className={`mb-1 ${isLarge ? "text-sm" : "text-xs"} text-text-secondary`}>{props.label}</Text>
      )}
      <View className="flex-row items-center gap-2">
        <FeedbackPressable
          kind="scale"
          className={buttonCn}
          testID="edit-weight-minus"
          accessibilityLabel="Decrease weight"
          onPress={() => {
            Haptics_play("light");
            const value = getValue();
            if (value) {
              if (value.unit === "%") {
                const newValue = Weight_buildPct(value.value - 1);
                setText(String(newValue.value));
                props.onUpdate(newValue);
              } else {
                const newWeight = Weight_decrement(value, props.settings, props.exerciseType);
                setText(String(newWeight.value));
                props.onUpdate(newWeight);
              }
            }
          }}
        >
          <Text className={signCn}>-</Text>
        </FeedbackPressable>
        <View className="flex-row items-center flex-1 gap-2">
          <View className="flex-1">
            <TextInput
              className={`w-full px-4 ${isLarge ? "py-3 text-2xl" : "py-2 text-base"} border rounded-lg bg-background-default border-border-prominent text-text-primary`}
              keyboardType="numeric"
              value={text}
              data-testid={testId}
              testID={testId}
              onChangeText={(t) => {
                const normalized = MathUtils_normalizeNumStr(t);
                setText(normalized);
                if (normalized !== "" && !isNaN(Number(normalized))) {
                  props.onUpdate(buildWeight(Number(normalized), unit));
                }
              }}
              onBlur={() => {
                const value = getValue();
                if (value != null) {
                  props.onUpdate(value);
                }
              }}
              selectTextOnFocus={Platform.OS === "ios"}
            />
          </View>
          <InputWeightUnit
            value={unit}
            units={availableUnits}
            onChange={(u) => {
              setUnit(u);
              const v = Number(text);
              if (!isNaN(v)) {
                props.onUpdate(buildWeight(v, u));
              }
            }}
          />
        </View>
        {unit !== "%" && (
          <ButtonIcon
            name="edit-weight-calculator"
            testID="edit-weight-calculator"
            accessibilityLabel="Calculator"
            className={buttonCn}
            onPress={() => openCalculator({ unit: unit as IUnit })}
          >
            <IconCalculator size={isLarge ? 22 : 16} />
          </ButtonIcon>
        )}
        <FeedbackPressable
          kind="scale"
          className={buttonCn}
          testID="edit-weight-plus"
          accessibilityLabel="Increase weight"
          onPress={() => {
            Haptics_play("light");
            const value = getValue();
            if (value) {
              if (value.unit === "%") {
                const newValue = Weight_buildPct(value.value + 1);
                setText(String(newValue.value));
                props.onUpdate(newValue);
              } else {
                const newWeight = Weight_increment(value, props.settings, props.exerciseType);
                setText(String(newWeight.value));
                props.onUpdate(newWeight);
              }
            }
          }}
        >
          <Text className={signCn}>+</Text>
        </FeedbackPressable>
      </View>
    </View>
  );
}
