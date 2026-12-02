import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { HOME, PAPERS, SITE } from "@consts";
import { blogPath, canonicalUrl, FASTMOB_DESCRIPTION, FASTMOB_PATH, paperPath } from "../lib/seo";

const link = (title: string, path: string, description: string) =>
  `- [${title}](${canonicalUrl(path)}): ${description}`;

export const GET: APIRoute = async () => {
  const [papers, posts] = await Promise.all([
    getCollection("papers", ({ data }) => Boolean(data.description)),
    getCollection("blog", ({ slug, data }) => !data.draft && [
      "why-fastkit-mobility-is-so-much-faster",
      "how-to-find-friendships-in-the-city",
    ].includes(slug)),
  ]);
  const newestFirst = (a: { data: { date: Date } }, b: { data: { date: Date } }) =>
    b.data.date.valueOf() - a.data.date.valueOf();

  const lines = [
    `# ${SITE.NAME}`, "", `> ${HOME.DESCRIPTION}`, "",
    "## Profile and software", "",
    link(SITE.NAME, "/", "Biography, research interests, and academic profiles."),
    link("Fastkit-Mobility (fastmob)", FASTMOB_PATH, FASTMOB_DESCRIPTION), "",
    "## Research", "",
    link("Publications", "/papers/", PAPERS.DESCRIPTION),
    ...papers.sort(newestFirst).map(({ slug, data }) => link(data.title, paperPath(slug), data.description!)), "",
    "## Writing", "",
    ...posts.sort(newestFirst).map(({ slug, data }) => link(data.title, blogPath(slug), data.description)),
    "",
  ];
  return new Response(lines.join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
