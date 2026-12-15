# Repository Guidelines

Personal site built with Astro (see README.md). Use Node 20+ (`~/.nvm/versions/node/v20.20.1/bin`); the default Node 18.19 is too old.

## Blog posts (`src/content/blog/<slug>/index.mdx`)

- Use `.mdx` when a post needs components. Keep images next to the post and import them.
- **Emojis:** write the character (⭐ 💪 🥁), never a `:shortcode:`. `npm run lint:posts` (part of `npm run lint` and `npm run build`) fails on shortcodes.
- **Figures:** use `<Figure>` from `@components/Figure.astro`.
  - `alt` carries the full description, including what the old long caption said. It is what screen readers and search engines get.
  - `caption` is optional and short (under 140 characters). Leave it out when the surrounding text already explains the figure.
  - When a short caption still makes sense, use `captionSide="right"`. On wide screens it sits beside the picture, below it on narrow ones.
  - Never put disclaimers or long explanations inside a caption.
- **Layout components:** `Pair` (two images side by side, no captions), `SideBySide` (text on the left, the figure in `<div slot="figure">` on the right; stacks on narrow screens), `TLDR` (highlighted summary box).
- **Code blocks** get a copy button automatically from the script in `src/pages/blog/[...slug].astro`. Use fenced code blocks, not raw `<pre>`.
- The dev.to cross-poster (`devto/`) only converts `<Figure>` and HTML `viz` figures; see `devto/README.md` before cross-posting a post that uses the layout components.
