#!/usr/bin/env node
/**
 * Turn blog posts into dev.to articles.
 *
 *   node scripts/devto.mjs <slug|all>            build markdown + image assets (no network)
 *   node scripts/devto.mjs <slug|all> --send     create/update a DRAFT on dev.to
 *   node scripts/devto.mjs <slug|all> --publish  same, but published (asks you to confirm)
 *   node scripts/devto.mjs --sync                refresh devto/state.json (URLs, published?) from dev.to
 *
 * Needs DEVTO_API_KEY in .env (git-ignored) for --send / --publish.
 * Post source stays untouched; dev.to-only edits live in devto/polish/<slug>.json.
 * See devto/README.md.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import sharp from "sharp";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const rel = (...p) => path.join(ROOT, ...p);
const config = JSON.parse(fs.readFileSync(rel("devto/config.json"), "utf8"));
const SITE = config.siteUrl;
const PLACEHOLDERS = /TO BE ADDED|\(CITE\)|\(IMAGE|ADD RANDOM|\bTODO\b|\bFIXME\b/;

const args = process.argv.slice(2);
const flags = new Set(args.filter((a) => a.startsWith("--")));
const target = args.find((a) => !a.startsWith("--")) ?? (flags.has("--sync") ? "all" : undefined);
if (!target) {
  console.error("usage: node scripts/devto.mjs <slug|all> [--send|--publish]");
  process.exit(1);
}
const slugs = target === "all" ? Object.keys(config.posts) : [target];
for (const s of slugs) if (!config.posts[s]) die(`unknown slug "${s}" (see devto/config.json)`);

function die(msg) {
  console.error(`\n✖ ${msg}`);
  process.exit(1);
}

function loadEnv() {
  const p = rel(".env");
  if (!fs.existsSync(p)) return;
  for (const line of fs.readFileSync(p, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

function postFile(slug) {
  const dir = rel("src/content/blog", slug);
  const file = ["index.mdx", "index.md"].map((f) => path.join(dir, f)).find((f) => fs.existsSync(f));
  if (!file) die(`no index.md(x) for ${slug}`);
  return { dir, file };
}

function parseFrontMatter(src) {
  const m = src.match(/^---\n([\s\S]*?)\n---\n/);
  if (!m) die("missing front matter");
  const data = {};
  for (const line of m[1].split("\n")) {
    const kv = line.match(/^(\w+):\s*(.*)$/);
    if (kv) data[kv[1]] = kv[2].replace(/^"|"$/g, "");
  }
  return { data, body: src.slice(m[0].length) };
}

/** Split markdown into fenced-code and prose segments so rewrites never touch code. */
function mapProse(body, fn) {
  return body
    .split(/(^```[\s\S]*?^```[^\n]*$)/m)
    .map((seg, i) => (i % 2 ? seg : fn(seg)))
    .join("");
}

const decodeAttr = (s) => s.replace(/&quot;/g, '"').replace(/&amp;/g, "&");
const escapeAlt = (s) => s.replace(/[\[\]\n]/g, " ").replace(/\s+/g, " ").trim();

function renderViz(html, styleBlock, outPng) {
  const page = `<!doctype html><meta charset="utf-8"><style>
:root{--bg:#fdfdfc;--fg:#1c1c1a;--mut:#6b6b66;--link:#0b5fd1;--rule:#e4e3de;--code:#f1f0ec}
html,body{margin:0;background:var(--bg);color:var(--fg)}
body{width:680px;padding:20px;font-family:ui-serif,Georgia,serif;line-height:1.65}
</style>${styleBlock}${html}`;
  const tmp = rel("devto/out/_viz.html");
  fs.writeFileSync(tmp, page);
  const chrome = process.env.CHROME || "google-chrome";
  const raw = outPng + ".raw.png";
  execFileSync(
    chrome,
    ["--headless=new", "--no-sandbox", "--hide-scrollbars", "--force-device-scale-factor=2",
     "--window-size=720,2400", `--screenshot=${raw}`, "file://" + tmp],
    { stdio: "ignore" },
  );
  return sharp(raw)
    .trim({ background: "#fdfdfc", threshold: 8 })
    .extend({ top: 24, bottom: 24, left: 24, right: 24, background: "#fdfdfc" })
    .png()
    .toFile(outPng)
    .then(() => fs.unlinkSync(raw));
}

async function build(slug) {
  const cfg = config.posts[slug];
  const { dir, file } = postFile(slug);
  const { data, body: rawBody } = parseFrontMatter(fs.readFileSync(file, "utf8"));
  const assetDir = rel("public/devto", slug);
  fs.mkdirSync(assetDir, { recursive: true });
  fs.mkdirSync(rel("devto/out"), { recursive: true });
  const assetUrl = (name) => `${SITE}/devto/${slug}/${name}`;
  const assets = [];
  let body = rawBody;

  // MDX imports -> map identifier to image file
  const imports = {};
  for (const m of body.matchAll(/^import\s+(\w+)\s+from\s+"(\.\/[^"]+\.(?:png|jpe?g|webp|gif))";?$/gm)) imports[m[1]] = m[2];
  body = body.replace(/^import\s.+$/gm, "");

  // <style> blocks used by raw-HTML visualisations
  const styleBlock = [...body.matchAll(/<style>[\s\S]*?<\/style>/g)].map((m) => m[0]).join("\n");
  body = body.replace(/<style>[\s\S]*?<\/style>\n*/g, "");

  // <Figure src={x} alt="" caption="" /> -> image + italic caption
  body = body.replace(/<Figure\s+src=\{(\w+)\}\s+alt="([^"]*)"\s+caption="([^"]*)"\s*\/>/g, (_, id, alt, caption) => {
    const src = imports[id];
    if (!src) die(`${slug}: Figure uses unknown import "${id}"`);
    const name = path.basename(src);
    fs.copyFileSync(path.join(dir, src), path.join(assetDir, name));
    assets.push(assetUrl(name));
    return `![${escapeAlt(decodeAttr(alt))}](${assetUrl(name)})\n*${decodeAttr(caption)}*`;
  });
  if (/<Figure/.test(body)) die(`${slug}: a <Figure> was not converted`);

  // <figure class="viz ..."> HTML visualisations -> rendered PNGs
  let n = 0;
  const figs = [...body.matchAll(/<figure class="viz[^"]*">[\s\S]*?<\/figure>/g)];
  for (const m of figs) {
    n += 1;
    const name = `viz-${String(n).padStart(2, "0")}.png`;
    await renderViz(m[0], styleBlock, path.join(assetDir, name));
    assets.push(assetUrl(name));
    const cap = m[0].match(/<figcaption>([\s\S]*?)<\/figcaption>/);
    const text = (cap ? cap[1] : m[0]).replace(/<[^>]+>/g, " ").replace(/&gt;/g, ">").replace(/&lt;/g, "<").replace(/&amp;/g, "&");
    const alt = cap ? escapeAlt(text) : `Diagram: ${escapeAlt(text).slice(0, 110)}`;
    body = body.replace(m[0], `![${alt}](${assetUrl(name)})${cap ? `\n*${escapeAlt(text)}*` : ""}`);
  }

  body = body.replace(/&#123;/g, "{").replace(/&#125;/g, "}");
  // Inline math -> dev.to KaTeX liquid tag (prose only, never inside code fences)
  body = mapProse(body, (seg) =>
    seg.replace(/(?<![\\$`])\$([^$\n]+?)\$(?!\d)/g, (_, tex) => `{% katex inline %}${tex}{% endkatex %}`),
  );
  body = body.replace(/\]\((\/[^)]*)\)/g, (_, p) => `](${SITE}${p})`);

  // dev.to-only polish
  const polishPath = cfg.polish && rel(cfg.polish);
  if (polishPath && fs.existsSync(polishPath)) {
    for (const { find, replace } of JSON.parse(fs.readFileSync(polishPath, "utf8"))) {
      if (!body.includes(find)) die(`${slug}: polish text not found: "${find}" (source changed? update ${cfg.polish})`);
      body = body.split(find).join(replace);
    }
  }

  const canonical = `${SITE}/blog/${slug}/`;
  const header = [`*Originally published at [gustavohsantos.com](${canonical}).*`];
  if (data.githubRepository) header.push(`*Code: [${data.githubRepository}](https://github.com/${data.githubRepository})*`);
  body = `${header.join("  \n")}\n\n${body.trim()}\n`;

  const article = {
    title: data.title,
    description: data.description,
    tags: cfg.tags,
    canonical_url: canonical,
    body_markdown: body,
  };

  // lint
  const problems = [];
  const warnings = [];
  const ph = body.match(PLACEHOLDERS);
  if (ph) problems.push(`placeholder left in text: "${ph[0]}"`);
  if (cfg.tags.length > 4) problems.push("dev.to allows at most 4 tags");
  const noKatex = body.replace(/\{% katex inline %\}[\s\S]*?\{% endkatex %\}/g, "");
  if (/\{%|\{\{/.test(noKatex)) warnings.push("body contains '{%' or '{{' which dev.to may parse as Liquid; wrap in {% raw %} if it renders wrong");
  if (/<(?!\/?(?:details|summary|br|kbd|sup|sub)\b)[a-z]+[\s>]/i.test(mapProse(body, (s) => s.replace(/`[^`]*`/g, "")))) warnings.push("raw HTML tags remain in prose");

  const front = `---\ntitle: ${JSON.stringify(article.title)}\npublished: false\ndescription: ${JSON.stringify(article.description)}\ntags: ${article.tags.join(", ")}\ncanonical_url: ${canonical}\n---\n\n`;
  fs.writeFileSync(rel("devto/out", `${slug}.md`), front + body);
  console.log(`✔ ${slug}: devto/out/${slug}.md  (${assets.length} images in public/devto/${slug}/)`);
  for (const w of warnings) console.log(`  ! ${w}`);
  for (const p of problems) console.log(`  ✖ ${p}`);
  return { slug, article, assets, canonical, problems };
}

async function exists(url) {
  const r = await fetch(url, { method: "HEAD", redirect: "follow" }).catch(() => null);
  return !!r && r.ok;
}

async function myArticles() {
  const res = await fetch("https://dev.to/api/articles/me/all?per_page=1000", {
    headers: { "api-key": process.env.DEVTO_API_KEY, Accept: "application/vnd.forem.api-v1+json" },
  });
  if (!res.ok) die(`dev.to answered ${res.status} when listing your articles`);
  return res.json();
}

async function sync() {
  const state = JSON.parse(fs.readFileSync(rel("devto/state.json"), "utf8"));
  const mine = await myArticles();
  for (const [slug, prev] of Object.entries(state)) {
    const live = mine.find((a) => a.id === prev.id);
    if (!live) { console.log(`! ${slug}: not found on dev.to`); continue; }
    state[slug] = { id: live.id, url: live.url, published: !!live.published };
    console.log(`✔ ${slug}: ${live.published ? "PUBLISHED" : "draft"} ${live.url}`);
  }
  fs.writeFileSync(rel("devto/state.json"), JSON.stringify(state, null, 2) + "\n");
}

async function send(built, publish) {
  const state = JSON.parse(fs.readFileSync(rel("devto/state.json"), "utf8"));
  const { slug, article, assets, canonical, problems } = built;
  if (problems.length) die(`${slug}: fix the problems above before sending.`);
  for (const url of [canonical, ...assets]) {
    if (!(await exists(url))) die(`${slug}: ${url} is not live yet. Commit and deploy public/devto/ and the post to the site first.`);
  }
  if (publish) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    const answer = await rl.question(`Publish "${article.title}" publicly on dev.to? Type the slug to confirm: `);
    rl.close();
    if (answer.trim() !== slug) die("not confirmed; nothing sent.");
  }
  let prev = state[slug];
  // Never un-publish: take the live status from dev.to before updating an existing article.
  if (prev) {
    const mine = await myArticles();
    const live = mine.find((a) => a.id === prev.id);
    if (!live) die(`${slug}: article ${prev.id} not found on your dev.to account (deleted?). Remove it from devto/state.json to create a new one.`);
    prev = { ...prev, published: !!live.published };
  }
  const res = await fetch(`https://dev.to/api/articles${prev ? `/${prev.id}` : ""}`, {
    method: prev ? "PUT" : "POST",
    headers: {
      "api-key": process.env.DEVTO_API_KEY,
      "Content-Type": "application/json",
      Accept: "application/vnd.forem.api-v1+json",
    },
    body: JSON.stringify({ article: { ...article, published: publish || !!prev?.published } }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) die(`${slug}: dev.to answered ${res.status}: ${JSON.stringify(json)}`);
  state[slug] = { id: json.id, url: json.url, published: !!json.published };
  fs.writeFileSync(rel("devto/state.json"), JSON.stringify(state, null, 2) + "\n");
  console.log(`✔ ${slug}: ${prev ? "updated" : "created"} ${json.published ? "PUBLISHED" : "draft"} -> ${json.url}`);
}

loadEnv();
if (flags.has("--sync")) {
  if (!process.env.DEVTO_API_KEY) die("DEVTO_API_KEY is not set. Put it in .env (see .env.example).");
  await sync();
  process.exit(0);
}
const sending = flags.has("--send") || flags.has("--publish");
if (sending && !process.env.DEVTO_API_KEY) die("DEVTO_API_KEY is not set. Put it in .env (see .env.example).");
for (const slug of slugs) {
  const built = await build(slug);
  if (sending) {
    await send(built, flags.has("--publish"));
    await new Promise((r) => setTimeout(r, 2000)); // stay well under dev.to rate limits
  }
}
