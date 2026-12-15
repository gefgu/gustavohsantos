import { defineConfig } from "astro/config";
import mdx from "@astrojs/mdx";
import sitemap from "@astrojs/sitemap";
import tailwind from "@astrojs/tailwind";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import remarkReadingTime from "./src/lib/remark-reading-time.ts";

export default defineConfig({
  site: "https://gustavohsantos.com",
  integrations: [mdx(), sitemap(), tailwind()],
  markdown: {
    remarkPlugins: [remarkMath, [remarkReadingTime, { wordsPerMinute: 200 }]],
    rehypePlugins: [rehypeKatex],
    shikiConfig: { wrap: true },
  },
});
