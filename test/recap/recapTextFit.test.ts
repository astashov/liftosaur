import "mocha";
import { expect } from "chai";
import {
  RecapTextFit_font,
  RecapTextFit_tradingCardWidth,
  RecapTextFit_wrap,
} from "../../src/models/recap/recapTextFit";

describe("RecapTextFit", () => {
  it("keeps the wanted font when the longest text fits", () => {
    expect(RecapTextFit_font(["97", "111"], 48, 18)).to.equal(18);
  });

  it("shrinks every text to the font the longest one needs", () => {
    expect(RecapTextFit_font(["7", "1.55M"], 34, 18)).to.be.closeTo(34 / (5 * 0.62), 1e-9);
  });

  it("stops at the minimum font, so a long name wraps instead", () => {
    expect(RecapTextFit_font(["Romanian Deadlift, Trap Bar · Nov 28"], 200, 24, "bold", 16)).to.equal(16);
    expect(RecapTextFit_font(["Romanian Deadlift, Trap Bar · Nov 28"], 200, 12, "bold", 16)).to.equal(12);
  });

  it("keeps times, dates and short endings on one line", () => {
    expect(RecapTextFit_wrap("60% of your workouts started between 6 AM and 9 AM.")).to.equal(
      "60% of your workouts started between 6\u00A0AM and 9\u00A0AM."
    );
    expect(RecapTextFit_wrap("Workout #500 was on Feb 28. You're at 581 now.")).to.equal(
      "Workout #500 was on Feb\u00A028. You're at 581\u00A0now."
    );
    expect(RecapTextFit_wrap("Your year in the gym")).to.equal("Your year in the\u00A0gym");
  });

  it("leaves a long ending breakable, so it cannot overflow the line", () => {
    expect(RecapTextFit_wrap("Your favorite exercise")).to.equal("Your favorite exercise");
    expect(RecapTextFit_wrap("Deadlift")).to.equal("Deadlift");
  });

  it("sizes the trading card by width on a tall page and by the space above the caption on a short one", () => {
    expect(RecapTextFit_tradingCardWidth(400, 900, 0)).to.be.closeTo(336, 1e-9);
    expect(RecapTextFit_tradingCardWidth(400, 540, 100)).to.be.closeTo((440 * 63) / 88, 1e-9);
    expect(RecapTextFit_tradingCardWidth(400, 50, 100)).to.equal(0);
  });
});
