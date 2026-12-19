import "mocha";
import { expect } from "chai";
import { RecapEgg_cardMotion, RecapEgg_confetti, RecapEgg_initial } from "../../src/models/recap/recapEgg";

describe("RecapEgg", () => {
  it("keeps the card behind the egg at rest until the egg opens, and shares it opened", () => {
    expect(RecapEgg_initial("play")).to.equal("closed");
    expect(RecapEgg_initial("final")).to.equal("open");
    expect(RecapEgg_cardMotion("play", "closed")).to.equal("rest");
    expect(RecapEgg_cardMotion("play", "opening")).to.equal("rest");
    expect(RecapEgg_cardMotion("play", "open")).to.equal("play");
    expect(RecapEgg_cardMotion("final", "open")).to.equal("final");
    expect(RecapEgg_cardMotion("rest", "open")).to.equal("rest");
  });

  it("gives the same 60 confetti pieces for the same seed", () => {
    const a = RecapEgg_confetti(7);
    expect(a.length).to.equal(60);
    expect(RecapEgg_confetti(7)).to.deep.equal(a);
    expect(RecapEgg_confetti(8)).to.not.deep.equal(a);
  });

  it("throws pieces out 140 to 400 px, biased downward, within 150 ms", () => {
    for (const p of RecapEgg_confetti(3)) {
      const distance = Math.hypot(p.dx, p.dy - 200);
      expect(distance).to.be.within(140, 400);
      expect(p.delayMs).to.be.within(0, 150);
    }
  });
});
