import "mocha";
import { expect } from "chai";
import {
  RecapCalendarLayout_build,
  RecapCalendarLayout_busiestMonth,
  RecapCalendarLayout_countAt,
  RecapCalendarLayout_doneAtMs,
  RecapCalendarLayout_dot,
  RecapCalendarLayout_view,
} from "../../src/models/recap/recapCalendarLayout";

function counts(days: Record<number, number>): number[] {
  const result = Array(365).fill(0);
  Object.entries(days).forEach(([day, n]) => {
    result[Number(day)] = n;
  });
  return result;
}

describe("RecapCalendarLayout", () => {
  it("lays out 365 days in 12 months, Monday first", () => {
    const layout = RecapCalendarLayout_build(2026, counts({}), 330);
    expect(layout.cells.length).to.equal(365);
    expect(layout.months.map((m) => m.label)).to.deep.equal([
      "JAN",
      "FEB",
      "MAR",
      "APR",
      "MAY",
      "JUN",
      "JUL",
      "AUG",
      "SEP",
      "OCT",
      "NOV",
      "DEC",
    ]);
    const jan1 = layout.cells[0];
    const jan5 = layout.cells[4];
    expect(jan5.x).to.be.lessThan(jan1.x);
    expect(jan5.y).to.be.greaterThan(jan1.y);
    expect(layout.months[6].y).to.be.greaterThan(layout.months[5].y);
  });

  it("lights workout days in date order, starting with the first at 0 ms", () => {
    const layout = RecapCalendarLayout_build(2026, counts({ 10: 1, 40: 2, 200: 1 }), 330);
    const lit = layout.cells.filter((c) => c.count > 0);
    expect(lit[0].litAtMs).to.equal(0);
    expect(lit[1].litAtMs).to.be.greaterThan(lit[0].litAtMs);
    expect(lit[2].litAtMs).to.be.greaterThan(lit[1].litAtMs);
    expect(lit[2].litAtMs).to.be.at.most(RecapCalendarLayout_doneAtMs());
    expect(layout.cells.filter((c) => c.count === 0).every((c) => c.litAtMs === Infinity)).to.equal(true);
    expect(layout.firstX).to.equal(lit[0].x);
  });

  it("counts lit workouts as the timeline runs", () => {
    const layout = RecapCalendarLayout_build(2026, counts({ 10: 1, 40: 2, 200: 1 }), 330);
    expect(RecapCalendarLayout_countAt(layout, -1)).to.equal(0);
    expect(RecapCalendarLayout_countAt(layout, 0)).to.equal(1);
    expect(RecapCalendarLayout_countAt(layout, RecapCalendarLayout_doneAtMs())).to.equal(4);
    expect(layout.total).to.equal(4);
  });

  it("starts zoomed on the first workout and ends at full size", () => {
    const start = RecapCalendarLayout_view(0, 200, 400, 50, 60, 390);
    expect(start.scale).to.equal(30);
    expect(start.focusX).to.equal(200);
    const end = RecapCalendarLayout_view(RecapCalendarLayout_doneAtMs(), 200, 400, 50, 60, 390);
    expect(end.scale).to.equal(1);
    expect(end.focusX).to.equal(50);
    expect(end.focusY).to.equal(60);
  });

  it("pops a day bigger right after it lights, then settles", () => {
    const view = RecapCalendarLayout_view(5000, 0, 0, 0, 0, 390);
    const unlit = RecapCalendarLayout_dot(10, 10, 4, 4000, 3000, 0, 0, view);
    expect(unlit.lit).to.equal(false);
    const popping = RecapCalendarLayout_dot(10, 10, 4, 4000, 4100, 0, 0, view);
    const settled = RecapCalendarLayout_dot(10, 10, 4, 4000, 5000, 0, 0, view);
    expect(popping.r).to.be.greaterThan(settled.r);
    expect(settled.r).to.be.closeTo(4 * 0.92, 0.01);
  });

  it("names the busiest month", () => {
    expect(RecapCalendarLayout_busiestMonth(2026, counts({ 0: 1, 160: 1, 161: 2 }))).to.deep.equal({
      name: "June",
      count: 3,
    });
    expect(RecapCalendarLayout_busiestMonth(2026, counts({}))).to.equal(undefined);
  });
});
