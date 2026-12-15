import type { Root, RootContent } from "mdast";
import type { VFile } from "vfile";

const segmenter = new Intl.Segmenter("en", { granularity: "word" });

function countWords(node: Root | RootContent): number {
  if (node.type === "text") {
    return Array.from(segmenter.segment(node.value)).filter((part) => part.isWordLike).length;
  }

  if ("children" in node) {
    return node.children.reduce((total, child) => total + countWords(child), 0);
  }

  return 0;
}

export default function remarkReadingTime({ wordsPerMinute }: { wordsPerMinute: number }) {
  return (tree: Root, file: VFile) => {
    const frontmatter = file.data.astro?.frontmatter;
    if (frontmatter) {
      const wordCount = countWords(tree);
      frontmatter.wordCount = wordCount;
      frontmatter.readingMinutes = Math.max(1, Math.ceil(wordCount / wordsPerMinute));
    }
  };
}
