import "mocha";
import { expect } from "chai";
import { RecapSnapshot_key, RecapSnapshot_parse, RecapSnapshot_serialize } from "../../src/models/recap/recapSnapshot";
import { RecapDefinition_2026 } from "../../src/models/recap/recapDefinition";
import { IRecapCard } from "../../src/models/recap/recapTypes";

const cards: IRecapCard[] = [{ id: "streak", weeks: 12, startWeek: 0, trainedWeeks: [] }];

describe("RecapSnapshot", () => {
  it("uses one key per recap year and account", () => {
    expect(RecapSnapshot_key(RecapDefinition_2026, "anna")).to.equal("recap2026:anna");
  });

  it("reads back what it wrote", () => {
    expect(
      RecapSnapshot_parse(
        RecapSnapshot_serialize(cards, RecapDefinition_2026, "anna", "lb"),
        RecapDefinition_2026,
        "anna",
        "lb"
      )
    ).to.deep.equal(cards);
  });

  it("drops a snapshot owned by another account", () => {
    const json = RecapSnapshot_serialize(cards, RecapDefinition_2026, "ben", "lb");
    expect(RecapSnapshot_parse(json, RecapDefinition_2026, "anna", "lb")).to.equal(undefined);
  });

  it("drops a snapshot made under another rules version", () => {
    const json = RecapSnapshot_serialize(cards, { ...RecapDefinition_2026, rulesVersion: 0 }, "anna", "lb");
    expect(RecapSnapshot_parse(json, RecapDefinition_2026, "anna", "lb")).to.equal(undefined);
  });

  it("drops a snapshot saved before the format marker, which has no day counts", () => {
    const old = JSON.parse(RecapSnapshot_serialize(cards, RecapDefinition_2026, "anna", "lb"));
    delete old.format;
    expect(RecapSnapshot_parse(JSON.stringify(old), RecapDefinition_2026, "anna", "lb")).to.equal(undefined);
  });

  it("drops a snapshot from another year", () => {
    const json = RecapSnapshot_serialize(cards, { ...RecapDefinition_2026, id: "2025" }, "anna", "lb");
    expect(RecapSnapshot_parse(json, RecapDefinition_2026, "anna", "lb")).to.equal(undefined);
  });

  it("drops missing and broken values", () => {
    expect(RecapSnapshot_parse(undefined, RecapDefinition_2026, "anna", "lb")).to.equal(undefined);
    expect(RecapSnapshot_parse("{not json", RecapDefinition_2026, "anna", "lb")).to.equal(undefined);
    expect(RecapSnapshot_parse('{"cards": 1}', RecapDefinition_2026, "anna", "lb")).to.equal(undefined);
  });
});
