import type { APIRoute } from "astro";
import { canonicalUrl } from "../lib/seo";

const robotsTxt = `
User-agent: *
Allow: /

Sitemap: ${canonicalUrl("/sitemap-index.xml")}
`.trim();

export const GET: APIRoute = () => {
  return new Response(robotsTxt, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
    },
  });
};
