import "mocha";
import { expect } from "chai";
import { RecapPercentiles_ranks, RecapPercentiles_topCutoff } from "../../src/models/recap/recapPercentiles";

const oneToHundred = Array.from({ length: 100 }, (_, i) => i + 1);

describe("RecapPercentiles", () => {
  it("puts a lifter in the top 10% when fewer than 10% are higher", () => {
    expect(RecapPercentiles_topCutoff(oneToHundred, 0.1)).to.equal(91);
    expect(RecapPercentiles_topCutoff(oneToHundred, 0.01)).to.equal(100);
  });

  it("lets every tied lifter in when the tie straddles the cutoff", () => {
    const values = [...Array(85).fill(1), ...Array(15).fill(5)];
    expect(RecapPercentiles_topCutoff(values, 0.1)).to.equal(5);
  });

  it("gives no cutoff for a pool of zeros", () => {
    expect(RecapPercentiles_topCutoff([0, 0, 0], 0.1)).to.equal(Infinity);
  });

  it("makes a rank value strictly greater than its percent of the pool", () => {
    expect(RecapPercentiles_ranks(oneToHundred, [50, 90])).to.deep.equal([
      { value: 51, belowPercent: 50 },
      { value: 91, belowPercent: 90 },
    ]);
    const tied = [...Array(60).fill(30), ...Array(40).fill(60)];
    expect(RecapPercentiles_ranks(tied, [50])).to.deep.equal([{ value: 60, belowPercent: 50 }]);
  });

  it("drops a rank no value can reach", () => {
    expect(RecapPercentiles_ranks([5, 5, 5], [50])).to.deep.equal([]);
  });
});
