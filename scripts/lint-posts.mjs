// Checks blog posts for rules that ESLint does not cover. Run with `npm run lint:posts`.
//  1. No :emoji_shortcodes: (write the emoji itself; shortcodes only render on some platforms).
//  2. Every <Figure> has a detailed alt (at least 40 characters).
//  3. In posts dated 2026-12-15 or later, captions are short (at most 140 characters); older posts are exempt.
//  4. In posts dated 2026-12-16 or later, old and new code go in <CodeDiff>, not one block with # Old / # New comments.
import fs from "node:fs";
import path from "node:path";

const root = path.join(import.meta.dirname, "..", "src", "content", "blog");
const problems = [];

function posts(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return posts(p);
    return /\.mdx?$/.test(e.name) ? [p] : [];
  });
}

for (const file of posts(root)) {
  const text = fs.readFileSync(file, "utf8");
  const rel = path.relative(path.join(root, ".."), file);
  // Blank out code (fenced and inline) and URLs so they cannot trigger the shortcode check.
  const prose = text
    .replace(/```[\s\S]*?```/g, (m) => m.replace(/[^\n]/g, " "))
    .replace(/`[^`\n]*`/g, (m) => " ".repeat(m.length))
    .replace(/https?:\/\/\S+/g, (m) => " ".repeat(m.length));
  prose.split("\n").forEach((line, i) => {
    for (const m of line.matchAll(/(^|[\s(])(:[a-z0-9_+-]{2,}:)(?=$|[\s).,;!?])/g)) {
      problems.push(`${rel}:${i + 1}: emoji shortcode ${m[2]}; use the emoji character instead`);
    }
  });
  const date = (text.match(/^date:\s*(\S+)/m) ?? [])[1] ?? "";
  const shortCaptions = date >= "2026-12-15";
  if (date >= "2026-12-16") {
    for (const m of text.matchAll(/^```[^\n]*\n([\s\S]*?)^```/gm)) {
      if (/^\s*(#|\/\/)\s*(old|original)\b/im.test(m[1]) && /^\s*(#|\/\/)\s*(new|updated)\b/im.test(m[1])) {
        const line = text.slice(0, m.index).split("\n").length;
        problems.push(`${rel}:${line}: old and new code in one block; use <CodeDiff> with two blocks (see AGENTS.md)`);
      }
    }
  }
  for (const m of text.matchAll(/<Figure\b[\s\S]*?\/>/g)) {
    const tag = m[0];
    const line = text.slice(0, m.index).split("\n").length;
    const alt = tag.match(/\balt=(?:"((?:[^"\\]|\\.)*)"|\{"((?:[^"\\]|\\.)*)"\})/s);
    const cap = tag.match(/\bcaption=(?:"((?:[^"\\]|\\.)*)"|\{"((?:[^"\\]|\\.)*)"\})/s);
    const altText = alt ? alt[1] ?? alt[2] : "";
    if (altText.length < 40) problems.push(`${rel}:${line}: <Figure> needs a detailed alt (at least 40 characters)`);
    const capText = cap ? cap[1] ?? cap[2] : "";
    if (shortCaptions && capText.length > 140) problems.push(`${rel}:${line}: <Figure> caption is ${capText.length} characters; keep it under 140 and move detail to alt`);
  }
}

if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log("lint:posts ok");
