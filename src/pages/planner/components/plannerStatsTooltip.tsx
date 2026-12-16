import { JSX, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ISetSplit } from "../models/types";
import { n } from "../../../utils/math";
import { CollectionUtils_sort } from "../../../utils/collection";
import { TooltipPlacement_place } from "../../../utils/tooltipPlacement";

export function PlannerStatsTooltip(props: { split: ISetSplit; anchor: DOMRect }): JSX.Element | null {
  const ref = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ left: number; top: number } | undefined>(undefined);
  const { anchor } = props;
  useLayoutEffect(() => {
    const el = ref.current;
    if (el != null) {
      const size = { width: el.offsetWidth, height: el.offsetHeight };
      setPosition(
        TooltipPlacement_place(anchor, size, {
          width: document.documentElement.clientWidth,
          height: document.documentElement.clientHeight,
        })
      );
    }
  }, [anchor]);
  const exercises = CollectionUtils_sort(props.split.exercises, (a, b) => {
    if ((a.isSynergist && b.isSynergist) || (!a.isSynergist && !b.isSynergist)) {
      return a.exerciseName.localeCompare(b.exerciseName);
    } else if (a.isSynergist) {
      return 1;
    } else {
      return -1;
    }
  });
  if (exercises.length === 0) {
    return null;
  }

  return createPortal(
    <div
      ref={ref}
      className="fixed z-50 px-3 py-2 text-xs border bg-background-default border-border-neutral rounded-xl text-text-primary"
      style={{
        left: position?.left ?? 0,
        top: position?.top ?? 0,
        visibility: position == null ? "hidden" : "visible",
      }}
    >
      <ul style={{ minWidth: "14rem" }}>
        {exercises.map((exercise) => {
          const totalSets = exercise.strengthSets + exercise.hypertrophySets;
          return (
            <li
              key={exercise.exerciseName}
              className={`font-bold ${exercise.isSynergist ? "text-text-secondary" : "text-text-primary"}`}
            >
              {exercise.exerciseName}: {n(totalSets)} ({n(exercise.strengthSets)}s, {n(exercise.hypertrophySets)}h)
            </li>
          );
        })}
      </ul>
    </div>,
    document.body
  );
}
