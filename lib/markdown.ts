import GithubSlugger from "github-slugger";
import { toString } from "mdast-util-to-string";
import { remark } from "remark";
import remarkGfm from "remark-gfm";
import { visit } from "unist-util-visit";

export interface Section {
  id: string;
  title: string;
  /** 0 for a main section, 1 for a subsection. */
  depth: 0 | 1;
}

/** Lists the headings of a post. The ids match those rehype-slug puts on the page. */
export function getSections(markdown: string): Section[] {
  const slugger = new GithubSlugger();
  const sections: Section[] = [];

  visit(remark().use(remarkGfm).parse(markdown), "heading", (node) => {
    const title = toString(node, { includeImageAlt: false });
    // Every heading goes through the slugger so repeated titles number the same way.
    const id = slugger.slug(title);
    if (title && node.depth <= 3) {
      sections.push({ id, title, depth: node.depth === 3 ? 1 : 0 });
    }
  });

  return sections;
}
