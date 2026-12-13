# dev.to cross-posting

Turns blog posts into dev.to articles without touching the site's source. The canonical URL always points back to gustavohsantos.com.
Run everything from the repo root with Node 20+ and Google Chrome installed (`CHROME=/path` to override).

## One-time setup
1. Create a key at dev.to > Settings > Extensions > "Generate API Key".
2. `cp .env.example .env` and paste it after `DEVTO_API_KEY=` (`.env` is git-ignored).

## Cross-post a NEW post (checklist)
1. Write and deploy the post on the site first (push `main`, wait for the Pages run). Canonical URL and images must be live.
2. Register it in `devto/config.json` under `posts`:
   ```json
   "my-post-slug": { "tags": ["tag1", "tag2", "tag3", "tag4"], "polish": "devto/polish/my-post-slug.json" }
   ```
   `my-post-slug` is the folder name in `src/content/blog/`. dev.to allows at most 4 tags (lowercase, no hyphens).
3. Create `devto/polish/my-post-slug.json` (use `[]` for no edits). Each entry is a dev.to-only replacement:
   `{ "find": "exact text in the post", "replace": "fixed text" }`. Keep them to typos and grammar. The build fails if a `find` no longer exists.
4. `npm run devto -- my-post-slug` builds `devto/out/my-post-slug.md` (git-ignored) and its images in `public/devto/my-post-slug/`. Read the markdown.
5. Commit and push `public/devto/`, `devto/config.json` and the polish file, and wait for the deploy, so dev.to can fetch the images.
6. `npm run devto -- my-post-slug --send` creates a **draft** and records its id in `devto/state.json`.
7. Review the draft on dev.to (images, math, canonical link) and press Publish there.
   (`--publish` publishes from the terminal after you type the slug.)
8. `npm run devto -- --sync`, then commit `devto/state.json`.

## Later edits
- Edit the post on the site, deploy, run `npm run devto -- <slug> --send`. This updates the same dev.to article and never un-publishes it.
- It overwrites edits you made on dev.to itself, so edit in one place only.
- `npm run devto -- --sync` refreshes `devto/state.json` (published status and URLs) from dev.to.

## What it does to the text
- Drops MDX imports and `<style>`; `<Figure>` and `<figure class="viz">` become images with the caption in italics
  (blog figures are copied; HTML visualisations are rendered to PNG with headless Chrome).
- `$...$` becomes dev.to's `{% katex inline %}` tag; site-relative links become absolute.
- Adds an "Originally published at" line, plus the code repo when the post front matter has `githubRepository`.
- Refuses to send while placeholders such as `TO BE ADDED`, `(CITE)`, `TODO` remain, or when the post or its images are not live.
- Unsupported on dev.to: raw HTML/CSS in prose (use the `<figure class="viz">` pattern or an image), block math (`$$`).

## Current articles
See `devto/state.json` (id, URL, published).
