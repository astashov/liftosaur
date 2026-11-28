import "mocha";
import { expect } from "chai";
import { MarkdownHtml_render } from "../src/utils/markdownHtml";

describe("MarkdownHtml_render", () => {
  it("escapes raw HTML when HTML is disabled, and keeps it otherwise", () => {
    const value = 'Hi <img src=x onerror="alert(1)"> **bold**';
    expect(MarkdownHtml_render(value, true)).to.equal(
      "<p>Hi &lt;img src=x onerror=&quot;alert(1)&quot;&gt; <strong>bold</strong></p>\n"
    );
    expect(MarkdownHtml_render(value, false)).to.contain("<img src=x");
  });
});

describe("MarkdownHtml external links", () => {
  it("marks a bare domain that linkify turns into a link as nofollow", () => {
    const html = MarkdownHtml_render("Partly, hevy.com edits one routine", false);
    expect(html).to.include('<a href="http://hevy.com" rel="nofollow noopener" target="_blank">hevy.com</a>');
  });

  it("marks a markdown link to another site as nofollow, with or without raw HTML", () => {
    for (const isHtmlDisabled of [false, true]) {
      const html = MarkdownHtml_render("[Boostcamp](https://www.boostcamp.app/custom-program)", isHtmlDisabled);
      expect(html).to.include('rel="nofollow noopener"');
    }
  });

  it("leaves links to Liftosaur and relative links alone", () => {
    const html = MarkdownHtml_render(
      "[planner](/planner) [home](https://www.liftosaur.com/) [docs](https://liftosaur.com/doc) [top](#results)",
      false
    );
    expect(html).not.to.include("nofollow");
  });
});
