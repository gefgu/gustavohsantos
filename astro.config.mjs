import { defineConfig } from "astro/config";
import mdx from "@astrojs/mdx";
import sitemap from "@astrojs/sitemap";
import tailwind from "@astrojs/tailwind";
import remarkReadingTime from "./src/lib/remark-reading-time.ts";

export default defineConfig({
  site: "https://gustavohsantos.com",
  integrations: [mdx(), sitemap(), tailwind()],
  markdown: {
    remarkPlugins: [remarkReadingTime],
    shikiConfig: { wrap: true },
  },
});
