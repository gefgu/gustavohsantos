export function canonicalUrl(path: string): string {
  const url = new URL(path, import.meta.env.SITE);
  url.search = "";
  url.hash = "";
  if (!url.pathname.endsWith("/") && !/\.[^/]+$/.test(url.pathname)) {
    url.pathname += "/";
  }
  return url.href;
}

export const FASTMOB_PATH = "/projects/fastmob/";
export const FASTMOB_DESCRIPTION =
  "Fastkit-Mobility (fastmob) is a Rust-accelerated Python library for GPS trajectory processing and mobility analysis with pandas and Polars.";
export const FASTMOB_PAPER = "2026-netmob-fastmob";
export const SCHOLAR_PAPER = "2025-kdd-umc";
export const SCHOLAR_PDF = `/papers/${SCHOLAR_PAPER}/paper.pdf`;

export const paperPath = (slug: string) => `/papers/${slug}/`;
export const blogPath = (slug: string) => `/blog/${slug}/`;
export const authorId = () => `${canonicalUrl("/")}#person`;
