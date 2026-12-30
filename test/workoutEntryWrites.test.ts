import "mocha";
import { expect } from "chai";
import { IHistoryEntry, IHistoryRecord, ISet } from "../src/types";
import { Stats_getEmpty } from "../src/models/stats";
import { Settings_build } from "../src/models/settings";
import { WorkoutEntryWrites_apply, WorkoutEntryWrites_remove } from "../lambda/utils/workoutEntryWrites";
import { Program_createEmptyProgram, Program_evaluate } from "../src/models/program";

describe("WorkoutEntryWrites", () => {
  const settings = Settings_build();
  const evaluated = Program_evaluate(Program_createEmptyProgram(), settings);
  const context = { settings, evaluated, stats: Stats_getEmpty(), history: [] };

  const set = (isCompleted: boolean): ISet => ({ vtype: "set", id: "qwertz", index: 0, reps: 5, isCompleted });
  const entry = (id: string, extra: Partial<IHistoryEntry> = {}): IHistoryEntry => ({
    vtype: "history_entry",
    id,
    index: 0,
    exercise: { id: "squat", equipment: "barbell" },
    sets: [set(false)],
    warmupSets: [],
    ...extra,
  });
  const record = (entries: IHistoryEntry[], extra: Partial<IHistoryRecord> = {}): IHistoryRecord => ({
    vtype: "progress",
    id: 0,
    date: "2026-03-01T18:00:00Z",
    startTime: 1,
    programId: "sample",
    programName: "Sample",
    day: 1,
    dayName: "Day 1",
    entries: entries.map((e, index) => ({ ...e, index })),
    ...extra,
  });

  it("keeps the open exercise and the rest timer on their exercise when another one moves", () => {
    const progress = record([entry("a"), entry("b"), entry("c")], { currentEntryIndex: 1, timerEntryIndex: 1 });
    const result = WorkoutEntryWrites_apply(progress, { entryId: "c", index: 0 }, undefined, context);
    expect(result.success && result.data.entries.map((e) => [e.id, e.index])).to.deep.equal([
      ["c", 0],
      ["a", 1],
      ["b", 2],
    ]);
    expect(result.success && result.data).to.include({ currentEntryIndex: 2, timerEntryIndex: 2 });
  });

  it("puts an exercise at the end when the index is past it", () => {
    const progress = record([entry("a"), entry("b")]);
    const result = WorkoutEntryWrites_apply(progress, { entryId: "a", index: 9 }, undefined, context);
    expect(result.success && result.data.entries.map((e) => e.id)).to.deep.equal(["b", "a"]);
  });

  it("ends a superset when removing an exercise leaves one alone in it", () => {
    const inGroup = (id: string, superset: string): IHistoryEntry => entry(id, { superset });
    const supersetsAfterRemovingA = (entries: IHistoryEntry[]): (string | undefined)[] | false => {
      const result = WorkoutEntryWrites_remove(record(entries), "a", settings);
      return result.success && result.data.entries.map((e) => e.superset);
    };
    const pair = [inGroup("a", "A"), inGroup("b", "A"), inGroup("c", "B")];
    expect(supersetsAfterRemovingA(pair)).to.deep.equal([undefined, "B"]);
    expect(supersetsAfterRemovingA([...pair, inGroup("d", "A")])).to.deep.equal(["A", "B", "A"]);
  });

  it("swaps an exercise after its warmups, and refuses after a work set", () => {
    const legPress = { id: "legPress" as const, equipment: "leverageMachine" };
    const write = { entryId: "a", exerciseId: "legPress_leverageMachine" };
    const warmedUp = record([entry("a", { warmupSets: [set(true)] })]);
    const swapped = WorkoutEntryWrites_apply(warmedUp, write, legPress, context);
    expect(swapped.success && swapped.data.entries[0].exercise).to.deep.equal(legPress);
    const worked = WorkoutEntryWrites_apply(record([entry("a", { sets: [set(true)] })]), write, legPress, context);
    expect(!worked.success && worked.error.code).to.equal("entry_has_completed_sets");
  });

  it("refuses to change one of two exercises with the same id", () => {
    const progress = record([entry("a"), entry("a")]);
    const result = WorkoutEntryWrites_apply(progress, { entryId: "a", index: 1 }, undefined, context);
    expect(!result.success && result.error.code).to.equal("ambiguous_entry");
  });
});
