// Build-time line diff of two Shiki-highlighted code blocks.

export type Kind = "same" | "add" | "del";
export type Cell = { no: number; html: string; kind: Kind };
export type SplitRow = { old?: Cell; new?: Cell };
export type UnifiedLine = { kind: Kind; html: string; oldNo?: number; newNo?: number };
export type Chunk<T> = { folded: boolean; rows: T[] };

type Line = { html: string; text: string };

const CONTEXT = 3;
const MIN_FOLD = 4;

const ENTITIES: Record<string, string> = { lt: "<", gt: ">", amp: "&", quot: "\"", apos: "'", nbsp: " " };

function decode(text: string): string {
  return text.replace(/&(#x?[0-9a-f]+|\w+);/gi, (whole, code: string) => {
    if (code[0] !== "#") return ENTITIES[code] ?? whole;
    const hex = code[1] === "x" || code[1] === "X";
    return String.fromCodePoint(parseInt(code.slice(hex ? 2 : 1), hex ? 16 : 10));
  });
}

function blocks(html: string): Line[][] {
  return [...html.matchAll(/<pre[^>]*>\s*<code[^>]*>([\s\S]*?)<\/code>\s*<\/pre>/g)].map(([, inner]) => {
    const lines = inner.split("\n").map((raw) => {
      const content = raw.replace(/^<span class="line">/, "").replace(/<\/span>$/, "");
      return { html: content, text: decode(content.replace(/<[^>]*>/g, "")) };
    });
    while (lines.length && !lines[lines.length - 1].text.trim()) lines.pop();
    while (lines.length && !lines[0].text.trim()) lines.shift();
    return lines;
  });
}

/** Longest common subsequence of lines. Blank lines weigh little, so they do not split a rewrite apart. */
function diff(a: Line[], b: Line[]): UnifiedLine[] {
  const key = (line: Line) => line.text.trimEnd();
  const weight = (line: Line) => (key(line) ? 1 : 0.1);
  const score = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      score[i][j] = Math.max(score[i + 1][j], score[i][j + 1]);
      if (key(a[i]) === key(b[j])) score[i][j] = Math.max(score[i][j], score[i + 1][j + 1] + weight(a[i]));
    }
  }
  const out: UnifiedLine[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && key(a[i]) === key(b[j]) && score[i][j] === score[i + 1][j + 1] + weight(a[i])) {
      out.push({ kind: "same", html: b[j].html, oldNo: ++i, newNo: ++j });
    } else if (i < a.length && (j >= b.length || score[i + 1][j] >= score[i][j + 1])) {
      out.push({ kind: "del", html: a[i].html, oldNo: ++i });
    } else {
      out.push({ kind: "add", html: b[j].html, newNo: ++j });
    }
  }
  return out;
}

/** Pairs each run of removed lines with the run of added lines that replaces it. */
function sideBySide(lines: UnifiedLine[], oldLines: Line[]): SplitRow[] {
  const rows: SplitRow[] = [];
  let dels: Cell[] = [];
  let adds: Cell[] = [];
  const flush = () => {
    for (let k = 0; k < Math.max(dels.length, adds.length); k++) rows.push({ old: dels[k], new: adds[k] });
    dels = [];
    adds = [];
  };
  for (const line of lines) {
    if (line.kind === "del") dels.push({ no: line.oldNo!, html: line.html, kind: "del" });
    else if (line.kind === "add") adds.push({ no: line.newNo!, html: line.html, kind: "add" });
    else {
      flush();
      rows.push({
        old: { no: line.oldNo!, html: oldLines[line.oldNo! - 1].html, kind: "same" },
        new: { no: line.newNo!, html: line.html, kind: "same" },
      });
    }
  }
  flush();
  return rows;
}

/** Folds long unchanged runs, keeping a few lines of context next to each change. */
function fold<T>(rows: T[], unchanged: (row: T) => boolean): Chunk<T>[] {
  const chunks: Chunk<T>[] = [];
  const push = (folded: boolean, part: T[]) => {
    if (!part.length) return;
    const last = chunks[chunks.length - 1];
    if (!folded && last && !last.folded) last.rows.push(...part);
    else chunks.push({ folded, rows: [...part] });
  };
  let start = 0;
  while (start < rows.length) {
    let end = start;
    while (end < rows.length && unchanged(rows[end]) === unchanged(rows[start])) end++;
    const run = rows.slice(start, end);
    const head = start === 0 ? 0 : CONTEXT;
    const tail = end === rows.length ? 0 : CONTEXT;
    if (unchanged(rows[start]) && run.length - head - tail >= MIN_FOLD) {
      push(false, run.slice(0, head));
      push(true, run.slice(head, run.length - tail));
      push(false, run.slice(run.length - tail));
    } else {
      push(false, run);
    }
    start = end;
  }
  return chunks;
}

export function buildDiff(html: string, title: string) {
  const found = blocks(html);
  if (found.length !== 2) {
    throw new Error(`<CodeDiff title="${title}"> needs exactly two fenced code blocks, found ${found.length}.`);
  }
  const [before, after] = found;
  const lines = diff(before, after);
  if (lines.every((line) => line.kind === "same")) {
    throw new Error(`<CodeDiff title="${title}">: the two code blocks are identical.`);
  }
  return {
    unified: fold(lines, (line) => line.kind === "same"),
    split: fold(sideBySide(lines, before), (row) => row.old?.kind === "same"),
    added: lines.filter((line) => line.kind === "add").length,
    removed: lines.filter((line) => line.kind === "del").length,
    newText: after.map((line) => line.text).join("\n") + "\n",
  };
}

const UNITS: Record<string, number> = { "µs": 1e-6, ms: 1e-3, s: 1, min: 60 };

/** "7.5 s" and "140 ms" give "54×". Returns nothing for text it cannot read. */
export function speedup(before: string, after: string): string | undefined {
  const seconds = (text: string) => {
    const match = /^~?\s*([\d.]+)\s*(µs|ms|s|min)$/.exec(text.trim());
    return match ? Number(match[1]) * UNITS[match[2]] : NaN;
  };
  const ratio = seconds(before) / seconds(after);
  if (!Number.isFinite(ratio) || ratio <= 1) return undefined;
  return `${ratio >= 10 ? Math.round(ratio) : ratio.toFixed(1)}×`;
}
