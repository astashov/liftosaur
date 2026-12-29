import { fireEvent, render, screen } from "@testing-library/react-native";
import { JSX, useContext } from "react";
import { View } from "react-native";
import { WorkoutExercisePager } from "../../src/components/workoutExercisePager.native";
import { WorkoutPagerHeightContext } from "../../src/components/workoutPagerHeightContext";

function Page(props: { id: string; index: number }): JSX.Element {
  const reportHeight = useContext(WorkoutPagerHeightContext);
  return <View testID={props.id} onLayout={(e) => reportHeight?.(props.index, e.nativeEvent.layout.height)} />;
}

function pager(ids: string[]): JSX.Element {
  const currentEntryIndex = ids.indexOf("row");
  return (
    <WorkoutExercisePager
      currentEntryId="row"
      currentEntryIndex={currentEntryIndex}
      entryCount={ids.length}
      pageWidth={400}
      forceUpdateEntryIndex={currentEntryIndex === 1}
      onIndexChange={jest.fn()}
    >
      {ids.map((id, index) => (
        <Page key={id} id={id} index={index} />
      ))}
    </WorkoutExercisePager>
  );
}

describe("WorkoutExercisePager", () => {
  it("keeps the selected exercise's height when it moves to a shorter exercise's position", async () => {
    await render(pager(["row", "curl"]));
    await fireEvent(screen.getByTestId("row"), "layout", { nativeEvent: { layout: { height: 1200 } } });
    await fireEvent(screen.getByTestId("curl"), "layout", { nativeEvent: { layout: { height: 540 } } });
    expect(screen.root).toHaveStyle({ height: 1200 });

    // Moving a page without resizing it may not trigger another layout event.
    await screen.rerender(pager(["curl", "row"]));
    expect(screen.root).toHaveStyle({ height: 1200 });
  });
});
