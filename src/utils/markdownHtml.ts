import MarkdownIt from "markdown-it";
import { DocAnchors_slug, DocAnchors_unique } from "./docAnchors";

type ICoreRule = Parameters<MarkdownIt["core"]["ruler"]["push"]>[1];

const anchoredHeadings = ["h2", "h3"];

const addHeadingIds: ICoreRule = (state) => {
  if (!state.env?.withAnchors) {
    return;
  }
  const used = new Set<string>();
  state.tokens.forEach((token, index) => {
    const inline = state.tokens[index + 1];
    if (token.type !== "heading_open" || !anchoredHeadings.includes(token.tag) || inline == null) {
      return;
    }
    const slug = DocAnchors_slug(inline.content);
    if (slug) {
      token.attrSet("id", DocAnchors_unique(slug, used));
    }
  });
};

function isExternalHref(href: string): boolean {
  if (!/^https?:\/\//i.test(href)) {
    return false;
  }
  try {
    const host = new URL(href).hostname.toLowerCase();
    return host !== "liftosaur.com" && !host.endsWith(".liftosaur.com");
  } catch {
    return false;
  }
}

const markExternalLinks: ICoreRule = (state) => {
  for (const token of state.tokens) {
    for (const child of token.children ?? []) {
      if (child.type === "link_open" && isExternalHref(child.attrGet("href") ?? "")) {
        child.attrSet("rel", "nofollow noopener");
        child.attrSet("target", "_blank");
      }
    }
  }
};

const md = new MarkdownIt({ html: true, linkify: true });
const mdWithoutHtml = new MarkdownIt({ html: false, linkify: true });
for (const instance of [md, mdWithoutHtml]) {
  instance.core.ruler.push("heading_ids", addHeadingIds);
  instance.core.ruler.push("external_links", markExternalLinks);
}

export function MarkdownHtml_render(value: string, isHtmlDisabled: boolean, withAnchors: boolean = false): string {
  return (isHtmlDisabled ? mdWithoutHtml : md).render(value, { withAnchors });
}
