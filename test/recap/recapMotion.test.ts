import "mocha";
import { expect } from "chai";
import { IRecapViewContext, RecapCardView_intro, RecapCardView_of } from "../../src/models/recap/recapCardView";
import { RecapCalendarLayout_doneAtMs } from "../../src/models/recap/recapCalendarLayout";
import {
  RecapMotion_count,
  RecapMotion_countDone,
  RecapMotion_countReached,
  RecapMotion_countText,
  RecapMotion_digitsLanded,
  RecapMotion_dropEase,
  RecapMotion_hintAtMs,
  RecapMotion_landings,
  RecapMotion_landingShake,
  RecapMotion_shakeEndMs,
  RecapMotion_plateLanding,
  RecapMotion_programDropOf,
  RecapMotion_programLanding,
  RecapMotion_sampled,
  RecapMotion_schedule,
  RecapMotion_stepOf,
  RecapMotion_weekCell,
} from "../../src/models/recap/recapMotion";

const lb: IRecapViewContext = { year: 2026, unit: "lb", nameOf: (e) => e.id };
const kg: IRecapViewContext = { ...lb, unit: "kg" };

describe("RecapMotion", () => {
  it("counts up only on workouts, streak, gym time, rest time and tonnage", () => {
    const counted = [
      RecapCardView_of({ id: "workouts", count: 52, byYear: [], dayCounts: [] }, lb),
      RecapCardView_of({ id: "streak", weeks: 10, startWeek: 0, trainedWeeks: [] }, lb),
      RecapCardView_of({ id: "gymTime", hours: 26 }, lb),
      RecapCardView_of({ id: "restTime", hours: 20 }, lb),
      RecapCardView_of({ id: "tonnage", tonnageLb: 463715 }, lb),
    ];
    for (const view of counted) {
      expect(RecapMotion_count(view), view.key).to.not.equal(undefined);
    }
    expect(RecapMotion_count(RecapCardView_of({ id: "weekday", weekday: 1, share: 1 }, lb))).to.equal(undefined);
  });

  it("does not count hours under 10, which show a decimal", () => {
    expect(RecapMotion_count(RecapCardView_of({ id: "gymTime", hours: 3.5 }, lb))).to.equal(undefined);
  });

  it("keeps the unit around the counted number", () => {
    const count = RecapMotion_count(RecapCardView_of({ id: "tonnage", tonnageLb: 463715 }, lb))!;
    expect(RecapMotion_countText(count, 0)).to.equal("0 lb");
    expect(RecapMotion_countText(count, Infinity)).to.equal("463,715 lb");
  });

  it("counts kg tonnage in kg", () => {
    const count = RecapMotion_count(RecapCardView_of({ id: "tonnage", tonnageLb: 220462 }, kg))!;
    expect(count.to).to.equal(100000);
    expect(RecapMotion_countText(count, Infinity)).to.equal("100,000 kg");
  });

  it("eases out, waits for the delay and runs longer past 1000", () => {
    const small = RecapMotion_count(RecapCardView_of({ id: "gymTime", hours: 52 }, lb))!;
    const big = RecapMotion_count(RecapCardView_of({ id: "tonnage", tonnageLb: 463715 }, lb))!;
    expect(small.durationMs).to.equal(900);
    expect(big.durationMs).to.equal(1400);
    expect(RecapMotion_countText(small, small.delayMs)).to.equal("0");
    expect(Number(RecapMotion_countText(small, small.delayMs + small.durationMs / 2))).to.be.within(45, 51);
    expect(RecapMotion_countDone(small, small.delayMs + small.durationMs - 1)).to.equal(false);
    expect(RecapMotion_countDone(small, small.delayMs + small.durationMs)).to.equal(true);
    expect(RecapMotion_countText(small, small.delayMs + small.durationMs)).to.equal("52");
  });

  it("marks the count reached on the first frame the final number shows, before the duration ends", () => {
    const small = RecapMotion_count(RecapCardView_of({ id: "gymTime", hours: 52 }, lb))!;
    const end = small.delayMs + small.durationMs;
    let firstFinal = end;
    for (let ms = small.delayMs; ms <= end; ms++) {
      if (RecapMotion_countText(small, ms) === "52") {
        firstFinal = ms;
        break;
      }
    }
    expect(firstFinal).to.be.lessThan(end - 100);
    expect(RecapMotion_countReached(small, firstFinal - 1)).to.equal(false);
    expect(RecapMotion_countReached(small, firstFinal)).to.equal(true);
  });

  it("counts the streak as its orange weeks pop, then shows the line and the dino", () => {
    const view = RecapCardView_of({ id: "streak", weeks: 3, startWeek: 2, trainedWeeks: [0, 2, 3, 4] }, lb);
    const count = RecapMotion_count(view)!;
    expect(RecapMotion_countText(count, 0)).to.equal("0");
    expect(RecapMotion_countText(count, RecapMotion_weekCell(2).startMs)).to.equal("1");
    expect(RecapMotion_countText(count, RecapMotion_weekCell(4).startMs)).to.equal("3");
    const steps = RecapMotion_schedule(view);
    expect(RecapMotion_stepOf(steps, "sub")?.delayMs).to.equal(1100);
    expect(RecapMotion_stepOf(steps, "art")?.delayMs).to.equal(1200);
  });

  it("pops the 52 weeks within a second, slow at both ends and fast in the middle", () => {
    const starts = Array.from({ length: 52 }, (_, i) => RecapMotion_weekCell(i).startMs);
    expect(starts[0]).to.equal(400);
    expect(starts[51]).to.be.closeTo(1400, 1e-9);
    expect(starts.every((s, i) => i === 0 || s > starts[i - 1])).to.equal(true);
    const edgeGap = starts[1] - starts[0];
    const middleGap = starts[26] - starts[25];
    expect(edgeGap).to.be.greaterThan(middleGap * 3);
  });

  it("counts workouts as the calendar lights them, and shows the busiest month after the zoom", () => {
    const dayCounts = Array(365).fill(0);
    dayCounts[3] = 1;
    dayCounts[100] = 2;
    const view = RecapCardView_of({ id: "workouts", count: 3, byYear: [], dayCounts }, lb);
    const count = RecapMotion_count(view)!;
    expect(RecapMotion_countText(count, -1)).to.equal("0");
    expect(RecapMotion_countText(count, 0)).to.equal("1");
    expect(RecapMotion_countText(count, count.durationMs - 1)).to.equal("3");
    expect(RecapMotion_countDone(count, count.durationMs)).to.equal(true);
    expect(RecapMotion_stepOf(RecapMotion_schedule(view), "sub")?.delayMs).to.be.greaterThan(count.durationMs);
    expect(RecapMotion_stepOf(RecapMotion_schedule(view), "art")?.delayMs).to.equal(RecapCalendarLayout_doneAtMs());
  });

  it("slams the big value in when it does not count", () => {
    const steps = RecapMotion_schedule(RecapCardView_of({ id: "weekday", weekday: 1, share: 1 }, lb));
    expect(RecapMotion_stepOf(steps, "big")).to.deep.include({ kind: "slam", delayMs: 200 });
    expect(RecapMotion_stepOf(steps, "sub")).to.deep.include({ kind: "rise", delayMs: 500, blur: 8 });
  });

  it("leaves the big value to the count-up and delays the line under it", () => {
    const steps = RecapMotion_schedule(RecapCardView_of({ id: "gymTime", hours: 26 }, lb));
    expect(RecapMotion_stepOf(steps, "big")).to.equal(undefined);
    expect(RecapMotion_stepOf(steps, "sub")).to.deep.include({ delayMs: 800 });
    expect(RecapMotion_stepOf(steps, "title")).to.deep.include({ kind: "slam", delayMs: 0, blur: 14 });
    expect(RecapMotion_stepOf(steps, "art")).to.deep.include({ kind: "fade", durationMs: 800, blur: 0 });
  });

  it("shows the intro line and the dino only after the last year digit lands", () => {
    const steps = RecapMotion_schedule(RecapCardView_intro(2026));
    const landed = RecapMotion_digitsLanded(4);
    expect(landed).to.be.greaterThan(RecapMotion_digitsLanded(3));
    expect(RecapMotion_stepOf(steps, "sub")?.delayMs).to.be.greaterThan(landed);
    expect(RecapMotion_stepOf(steps, "art")?.delayMs).to.equal(RecapMotion_stepOf(steps, "sub")?.delayMs);
    expect(RecapMotion_hintAtMs(RecapCardView_intro(2026))).to.be.greaterThan(
      RecapMotion_stepOf(steps, "art")?.delayMs ?? 0
    );
  });

  it("shakes the intro once per year digit, with no shakes overlapping", () => {
    const landings = RecapMotion_landings(RecapCardView_intro(2026));
    expect(landings.length).to.equal(4);
    expect(landings[3]).to.equal(RecapMotion_digitsLanded(4));
    const shake = RecapMotion_landingShake(landings);
    expect(shake.inputRange.every((x, i) => i === 0 || x > shake.inputRange[i - 1])).to.equal(true);
    expect(RecapMotion_shakeEndMs(landings)).to.equal(shake.inputRange[shake.inputRange.length - 1]);
  });

  it("drops the bottom program card first, so it lands under the ones above", () => {
    const starts = [0, 1, 2].map((slot) => RecapMotion_programDropOf(slot, 3).startMs);
    expect(starts[2]).to.be.lessThan(starts[1]);
    expect(starts[1]).to.be.lessThan(starts[0]);
  });

  it("shakes the plate card once per plate, when the plate reaches the bar", () => {
    const landings = RecapMotion_landings({ key: "p", theme: "violet", title: "", big: "", plates: 3 });
    expect(landings).to.deep.equal([0, 1, 2].map(RecapMotion_plateLanding));
    const shake = RecapMotion_landingShake(landings);
    expect(shake.inputRange.every((x, i) => i === 0 || x > shake.inputRange[i - 1])).to.equal(true);
  });

  it("drops program cards one by one, lands them with a small bounce and shakes on each landing", () => {
    expect(RecapMotion_dropEase(0)).to.equal(0);
    expect(RecapMotion_dropEase(0.82)).to.be.closeTo(1, 1e-9);
    expect(RecapMotion_dropEase(0.9)).to.be.lessThan(1);
    expect(RecapMotion_dropEase(1)).to.be.closeTo(1, 1e-9);
    expect(RecapMotion_programLanding(1)).to.be.greaterThan(RecapMotion_programLanding(0));
    const landings = [0, 1, 2].map(RecapMotion_programLanding);
    const shake = RecapMotion_landingShake(landings);
    expect(shake.inputRange.every((x, i) => i === 0 || x > shake.inputRange[i - 1])).to.equal(true);
    expect(shake.inputRange[0]).to.equal(RecapMotion_programLanding(0));
    expect(RecapMotion_landingShake([]).outputRange).to.deep.equal([0, 0]);
  });

  it("samples an easing curve into points the native driver can interpolate, overshoot included", () => {
    const overshoot = (u: number): number => u + Math.sin(u * Math.PI) * 0.5;
    const { inputRange, outputRange } = RecapMotion_sampled(400, 300, 0, 1, overshoot);
    expect(inputRange[0]).to.equal(400);
    expect(inputRange[inputRange.length - 1]).to.equal(700);
    expect(outputRange[0]).to.equal(0);
    expect(outputRange[outputRange.length - 1]).to.be.closeTo(1, 1e-9);
    expect(Math.max(...outputRange)).to.be.greaterThan(1);
  });
});
