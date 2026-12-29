import "mocha";
import { expect } from "chai";
import { ClimbingGrade_fromData, ClimbingGrade_isData, ClimbingGrade_parse } from "../src/models/climbingGradeParse";
import { HuecoGrade } from "../src/models/climbingGradeHueco";
import { YdsGrade } from "../src/models/climbingGradeYds";
import { Ordinal_compare } from "../src/models/ordinal";

function ordered(texts: string[], parse: (text: string) => { ordinal(): number } | undefined): boolean {
  const ordinals = texts.map((text) => parse(text)!.ordinal());
  return ordinals.every((n, i) => i === 0 || ordinals[i - 1] < n);
}

describe("climbing grades", () => {
  it("orders Hueco grades from VB up to V16", () => {
    expect(ordered(["VB", "V0", "V1", "V5", "V10", "V16"], (t) => ClimbingGrade_parse(t))).to.equal(true);
  });

  it("orders YDS grades, with +/- between the letters", () => {
    const grades = ["YDS5.10a-", "YDS5.10a", "YDS5.10a+", "YDS5.10b-", "YDS5.10b", "YDS5.11a", "YDS5.15d+"];
    expect(ordered(grades, (t) => ClimbingGrade_parse(t))).to.equal(true);
  });

  it("compares grades through the Ordinal contract", () => {
    const v5 = new HuecoGrade("V5");
    const v6 = new HuecoGrade("V6");
    expect(Ordinal_compare("<", v5, v6)).to.equal(true);
    expect(Ordinal_compare(">=", v5, v5)).to.equal(true);
  });

  it("parses each grade to its own scale class", () => {
    expect(ClimbingGrade_parse("V5")).to.be.instanceOf(HuecoGrade);
    expect(ClimbingGrade_parse("YDS5.10b")).to.be.instanceOf(YdsGrade);
    expect(ClimbingGrade_parse("YDS5.9")).to.be.instanceOf(YdsGrade);
  });

  it("builds a grade from its own scale only, through the base class", () => {
    expect(HuecoGrade.fromString("V5")?.text).to.equal("V5");
    expect(HuecoGrade.fromString("YDS5.9")).to.equal(undefined);
    expect(YdsGrade.fromString("YDS5.9")?.scale).to.equal("yds");
  });

  it("rejects grades that are not on either scale", () => {
    expect(ClimbingGrade_parse("V17")).to.equal(undefined);
    expect(ClimbingGrade_parse("YDS5.16a")).to.equal(undefined);
    expect(ClimbingGrade_parse("5.9")).to.equal(undefined);
    expect(ClimbingGrade_parse("hello")).to.equal(undefined);
  });

  it("round-trips through the persisted data form", () => {
    const data = new YdsGrade("YDS5.10a+").toData();
    expect(data).to.deep.equal({ scale: "yds", text: "YDS5.10a+" });
    expect(ClimbingGrade_fromData(data)?.text).to.equal("YDS5.10a+");
  });

  it("refuses persisted data whose scale does not match its text", () => {
    expect(ClimbingGrade_fromData({ scale: "hueco", text: "5.10a" })).to.equal(undefined);
  });

  it("recognises persisted grade data", () => {
    expect(ClimbingGrade_isData({ scale: "hueco", text: "V5" })).to.equal(true);
    expect(ClimbingGrade_isData(5)).to.equal(false);
    expect(ClimbingGrade_isData(undefined)).to.equal(false);
  });
});
