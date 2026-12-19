import "mocha";
import { expect } from "chai";
import { fxEntry, fxRecord, fxSet } from "../liftographFixtures";
import { RecapLoad_cards, IRecapLoadDeps, IRecapLoadInput } from "../../src/models/recap/recapLoad";
import { RecapDefinition_2026 } from "../../src/models/recap/recapDefinition";
import { RecapCalendar_utc } from "../../src/models/recap/recapCalendar";
import { RecapSnapshot_serialize } from "../../src/models/recap/recapSnapshot";

function input(workouts: number): IRecapLoadInput {
  return {
    records: Array.from({ length: workouts }, (_, i) =>
      fxRecord(new Date(Date.UTC(2026, 0, 5 + i * 7, 10)), [fxEntry("squat", [fxSet(100, 5)])])
    ),
    definition: RecapDefinition_2026,
    ctx: { localTime: RecapCalendar_utc(), groupsOf: () => ["legs"] },
    unit: "lb",
    owner: "anna",
  };
}

function deps(saved?: string): IRecapLoadDeps & { written: string[]; frames: number } {
  let clock = 0;
  const result = {
    written: [] as string[],
    frames: 0,
    readSnapshot: async () => saved,
    writeSnapshot: async (json: string) => {
      result.written.push(json);
    },
    nextFrame: async () => {
      result.frames += 1;
    },
    now: () => (clock += 5),
    isCancelled: () => false,
  };
  return result;
}

describe("RecapLoad", () => {
  it("returns the saved snapshot without folding history", async () => {
    const d = deps(
      RecapSnapshot_serialize(
        [{ id: "streak", weeks: 3, startWeek: 0, trainedWeeks: [] }],
        RecapDefinition_2026,
        "anna",
        "lb"
      )
    );
    const result = await RecapLoad_cards(input(30), d);
    expect(result).to.deep.equal({
      kind: "cards",
      cards: [{ id: "streak", weeks: 3, startWeek: 0, trainedWeeks: [] }],
    });
    expect(d.frames).to.equal(0);
    expect(d.written).to.deep.equal([]);
  });

  it("ignores a snapshot saved by another account on the same device", async () => {
    const d = deps(
      RecapSnapshot_serialize(
        [{ id: "streak", weeks: 3, startWeek: 0, trainedWeeks: [] }],
        RecapDefinition_2026,
        "ben",
        "lb"
      )
    );
    const result = await RecapLoad_cards(input(30), d);
    expect(result.kind).to.equal("cards");
    expect(result.kind === "cards" && result.cards).to.not.deep.equal([
      { id: "streak", weeks: 3, startWeek: 0, trainedWeeks: [] },
    ]);
    expect(JSON.parse(d.written[0]).owner).to.equal("anna");
  });

  it("in debug, ignores the saved deck and does not save the debug deck", async () => {
    const d = deps(
      RecapSnapshot_serialize(
        [{ id: "streak", weeks: 3, startWeek: 0, trainedWeeks: [] }],
        RecapDefinition_2026,
        "anna",
        "lb"
      )
    );
    const result = await RecapLoad_cards({ ...input(30), debug: true }, d);
    expect(result.kind === "cards" && result.cards.length).to.be.greaterThan(1);
    expect(d.written).to.deep.equal([]);
  });

  it("builds the deck when the snapshot read fails", async () => {
    const d = { ...deps(), readSnapshot: () => Promise.reject(new Error("storage")) };
    expect((await RecapLoad_cards(input(30), d)).kind).to.equal("cards");
  });

  it("still shows the deck when the snapshot write fails", async () => {
    const d = { ...deps(), writeSnapshot: () => Promise.reject(new Error("full")) };
    expect((await RecapLoad_cards(input(30), d)).kind).to.equal("cards");
  });

  it("builds in chunks and saves the snapshot", async () => {
    const d = deps();
    const result = await RecapLoad_cards(input(30), d);
    expect(result.kind).to.equal("cards");
    expect(d.frames).to.be.greaterThan(1);
    expect(d.written).to.have.length(1);
  });

  it("saves nothing under 10 workouts, so the deck can appear later", async () => {
    const d = deps();
    expect(await RecapLoad_cards(input(5), d)).to.deep.equal({ kind: "notEnough" });
    expect(d.written).to.deep.equal([]);
  });

  it("stops and saves nothing when the screen closes", async () => {
    const d = { ...deps(), isCancelled: () => true };
    expect(await RecapLoad_cards(input(30), d)).to.deep.equal({ kind: "cancelled" });
  });
});
