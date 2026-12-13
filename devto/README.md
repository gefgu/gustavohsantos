# dev.to cross-posting

Turns the blog posts into dev.to articles without touching the site's source.
Canonical URL always points back to gustavohsantos.com.

## One-time setup
1. Create a key at dev.to > Settings > Extensions > "Generate API Key".
2. `cp .env.example .env` and paste it after `DEVTO_API_KEY=` (`.env` is git-ignored).

## Each post
1. Deploy the post to the site first (canonical URL and images must be live).
2. `npm run devto -- <slug>` builds `devto/out/<slug>.md` for review and writes the images to `public/devto/<slug>/`
   (blog figures are copied; the HTML visualisations are rendered to PNG with headless Chrome).
3. Commit and deploy `public/devto/`, so dev.to can fetch the images.
4. `npm run devto -- <slug> --send` creates (or, using `devto/state.json`, updates) a **draft**.
5. Open the draft on dev.to, read it, then press Publish. Or: `npm run devto -- <slug> --publish` (asks you to type the slug).

`<slug>` can be `all`. Slugs and tags are in `devto/config.json` (dev.to allows at most 4 tags).

## What it does to the text
- Drops MDX imports and `<style>`; `<Figure>` and `<figure class="viz">` become images with the caption in italics.
- `$...$` becomes dev.to's `{% katex inline %}` tag; site-relative links become absolute.
- Adds an "Originally published at" line (and the code repo when the post has `githubRepository`).
- Applies `devto/polish/<slug>.json`: minimal typo/grammar fixes only for dev.to. Edit that list to change them;
  the build fails if a listed phrase no longer exists in the post.
- Refuses to send while placeholders such as `TO BE ADDED`, `(CITE)`, `TODO` are in the text.

Requires Node 20+ (Astro needs it too) and Google Chrome (`CHROME=/path` to override).
