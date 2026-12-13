#!/usr/bin/env python3
"""Generate the three implementation diagrams as editable SVG (Lato, 640 px wide)."""
import sys
from pathlib import Path

OUT = Path(sys.argv[1])
BLUE, BLUE_L = "#1a5ab0", "#cfe0f7"
TEAL, TEAL_L = "#00667f", "#cfe8ee"
ORANGE, ORANGE_L = "#d96f00", "#fdebc8"
INK, GRAY, GRAY_L, PANEL = "#111111", "#5f6673", "#d3d8df", "#f5f7fa"
W = 640


class Svg:
    def __init__(self, h, title, desc):
        self.h, self.title, self.desc, self.parts = h, title, desc, []

    def add(self, s):
        self.parts.append(s)

    def text(self, x, y, s, size=21, weight=400, fill=INK, anchor="start", style=""):
        self.add(f'<text x="{x:g}" y="{y:g}" font-size="{size}" font-weight="{weight}" fill="{fill}" '
                 f'text-anchor="{anchor}" {style}>{s}</text>')

    def rect(self, x, y, w, h, fill="none", stroke="none", sw=2, rx=0, extra=""):
        self.add(f'<rect x="{x:g}" y="{y:g}" width="{w:g}" height="{h:g}" rx="{rx}" fill="{fill}" '
                 f'stroke="{stroke}" stroke-width="{sw}" {extra}/>')

    def line(self, x1, y1, x2, y2, stroke=INK, sw=2, dash="", extra=""):
        d = f' stroke-dasharray="{dash}"' if dash else ""
        self.add(f'<line x1="{x1:g}" y1="{y1:g}" x2="{x2:g}" y2="{y2:g}" stroke="{stroke}" '
                 f'stroke-width="{sw}"{d} {extra}/>')

    def circle(self, x, y, r, fill="none", stroke="none", sw=2):
        self.add(f'<circle cx="{x:g}" cy="{y:g}" r="{r}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"/>')

    def arrow(self, x1, y1, x2, y2, stroke=GRAY, sw=2.5):
        self.line(x1, y1, x2, y2, stroke, sw, extra='marker-end="url(#ah-%s)"' % stroke[1:])

    def chip(self, cx, cy, label, w=54, h=32, fill="#fff", stroke=BLUE, color=INK, size=21, weight=700,
             dash="", sw=2.5, strike=False):
        d = f' stroke-dasharray="{dash}"' if dash else ""
        self.add(f'<rect x="{cx - w / 2:g}" y="{cy - h / 2:g}" width="{w}" height="{h}" rx="8" fill="{fill}" '
                 f'stroke="{stroke}" stroke-width="{sw}"{d}/>')
        self.text(cx, cy + size * 0.35, label, size, weight, color, "middle")
        if strike:
            self.line(cx - w / 2 + 6, cy, cx + w / 2 - 6, cy, ORANGE, 3)

    def save(self, name):
        markers = "".join(
            f'<marker id="ah-{c[1:]}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" '
            f'orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="{c}"/></marker>'
            for c in (GRAY, ORANGE, BLUE, TEAL))
        svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {self.h}" width="{W}" height="{self.h}" '
               f'font-family="Lato, \'DejaVu Sans\', sans-serif" role="img">\n<title>{self.title}</title>\n'
               f'<desc>{self.desc}</desc>\n<defs>{markers}</defs>\n'
               f'<rect width="{W}" height="{self.h}" fill="#fff"/>\n' + "\n".join(self.parts) + "\n</svg>\n")
        (OUT / name).write_text(svg)


# --------------------------------------------------------------------------- 1. encounter sweep
def encounter_sweep():
    s = Svg(640, "Encounter sweep in one cell",
            "Three stays sorted by start. Each new stay sets a cutoff 30 minutes after its start; the min-heap "
            "pops stays that end before the cutoff and pairs the new user with the rest. Pairs from all cells "
            "merge into one deduplicated daily edge set.")
    x0, ppm = 80, 520 / 180  # px per minute, 09:00 at x0
    X = lambda m: x0 + m * ppm
    s.text(10, 28, "Cell X, one day", 22, 700)
    s.text(630, 28, "minimum overlap: 30 min", 20, 400, GRAY, "end")
    for m, lab in ((0, "09:00"), (60, "10:00"), (120, "11:00"), (180, "12:00")):
        s.text(X(m), 58, lab, 19, 400, GRAY, "middle")
        s.line(X(m), 64, X(m), 276, GRAY_L, 1.5)
    rows = {"A": (112, 0, 90), "B": (174, 30, 120), "C": (236, 90, 180)}
    # overlap bands (what the pairs are)
    s.rect(X(30), 104, X(90) - X(30), 112, ORANGE_L)
    s.rect(X(90), 166, X(120) - X(90), 112, ORANGE_L)
    s.text((X(30) + X(90)) / 2 + 52, 166, "A–B", 19, 700, ORANGE, "middle")
    s.text((X(90) + X(120)) / 2, 228, "B–C", 19, 700, ORANGE, "middle")
    hh = lambda m: f"{9 + m // 60:02d}:{m % 60:02d}"
    for u, (y, a, b) in rows.items():
        s.text(44, y + 25, u, 24, 700, INK, "middle")
        s.rect(X(a), y, X(b) - X(a), 34, BLUE)
    # first 30 minutes of each arriving stay + cutoff lines
    for n, (u, m) in enumerate((("A", 0), ("B", 30), ("C", 90)), 1):
        y = rows[u][0]
        s.rect(X(m), y - 2, X(m + 30) - X(m), 38, "none", ORANGE, 3.5)
        s.line(X(m + 30), 100, X(m + 30), 276, ORANGE, 2.5, "7 5")
        s.circle(X(m + 30), 84, 13, ORANGE)
        s.text(X(m + 30), 91, str(n), 19, 700, "#fff", "middle")
    for u, (y, a, bb) in rows.items():
        s.rect(X(a + 30) + 4, y + 5, 118, 24, BLUE)
        s.text(X(a + 30) + 8, y + 24, f"{hh(a)}–{hh(bb)}", 19, 400, "#fff")
    # popped / kept annotations at cutoff 3
    s.arrow(X(90) + 4, 129, X(120) - 8, 129, ORANGE)
    s.text(X(120) + 10, 136, "✕ A popped", 20, 700, ORANGE)
    s.text(X(120) + 10, 198, "✓ B kept", 20, 700, TEAL)
    s.rect(10, 288, 24, 16, "none", ORANGE, 3)
    s.text(42, 302, "new stay's first 30 min", 20, 400, GRAY)
    s.line(250, 296, 280, 296, ORANGE, 2.5, "7 5")
    s.text(288, 302, "cutoff: end must be ≥ it", 20, 400, GRAY)

    # heap strip
    s.text(10, 340, "Min-heap by end time, when each stay starts", 21, 700)
    cols = [(10, "1", "cutoff 09:30", [], "no pair", GRAY),
            (220, "2", "cutoff 10:00", [("A 10:30", False)], "pair A–B", BLUE),
            (430, "3", "cutoff 11:00", [("A 10:30", True), ("B 11:00", False)], "pop A · pair B–C", BLUE)]
    for x, n, head, chips, res, col in cols:
        s.rect(x, 352, 200, 112, PANEL, GRAY_L, 1.5, 10)
        s.circle(x + 20, 376, 13, ORANGE)
        s.text(x + 20, 383, n, 19, 700, "#fff", "middle")
        s.text(x + 42, 383, head, 20, 700)
        if not chips:
            s.chip(x + 100, 417, "empty", 90, 32, "#fff", GRAY, GRAY, 19, 400, "5 4", 2)
        for i, (lab, popped) in enumerate(chips):
            cx = x + 52 + i * 96
            if popped:
                s.chip(cx, 417, lab + " ✕", 90, 32, ORANGE_L, ORANGE, INK, 19, 700)
            else:
                s.chip(cx, 417, lab, 90, 32, "#fff", BLUE, INK, 19, 700)
        s.text(x + 100, 453, res, 20, 700, col, "middle")
    s.text(10, 486, "New stay is pushed after pairing.", 20, 400, GRAY)

    # merge
    s.text(10, 524, "Pairs from every cell merge into one daily edge set", 21, 700)
    for i, (cell, pairs) in enumerate((("Cell X", ("A–B", "B–C")), ("Cell Y", ("B–C", "D–E")))):
        y = 538 + i * 48
        s.rect(10, y, 250, 40, PANEL, GRAY_L, 1.5, 10)
        s.text(20, y + 27, cell, 19, 700)
        for j, p in enumerate(pairs):
            dup = p == "B–C"
            s.chip(130 + j * 62 + 10, y + 20, p, 58, 30, "#fff", BLUE, INK, 19, 700)
    s.arrow(268, 580, 322, 580, GRAY)
    s.rect(332, 538, 298, 88, "#fff", BLUE, 2.5, 10)
    s.text(344, 566, "Day edge set", 20, 700)
    for j, p in enumerate(("A–B", "B–C", "D–E")):
        s.chip(374 + j * 82, 596, p, 72, 32, "#fff", BLUE, INK, 20, 700)
    s.text(10, 664, "B–C appears in both cells, stored once.", 20, 400, GRAY)
    s.h = 680
    s.save("encounter-sweep.svg")


# --------------------------------------------------------------------------- 2. roaring persistence
def roaring_persistence():
    s = Svg(560, "Roaring persistence for one source user",
            "Daily target bitmaps for source 7 are intersected with seen to add repeat counts and unioned into "
            "seen to add first-time targets. After three days the counts are 42:3, 81:2, 99:1.")
    s.text(10, 26, "Observed days stay as edge sets", 21, 700)
    for i in range(8):
        x = 10 + i * 60
        inb = i < 4
        s.rect(x, 40, 52, 34, BLUE_L if inb else PANEL, BLUE if inb else GRAY_L, 2, 7)
        s.text(x + 26, 64, str(i + 1), 20, 700, INK if inb else GRAY, "middle")
    s.text(500, 65, "…", 24, 700, GRAY)
    s.line(10, 84, 242, 84, BLUE, 3)
    s.text(10, 110, "temporary bitmaps: up to 4 days at a time", 19, 700, BLUE)

    s.text(10, 160, "One source row, user 7", 21, 700)
    cols = [(100, "Day 1", ["42", "81"], [], ["42", "81"], [("42", 1, "new"), ("81", 1, "new")]),
            (282, "Day 2", ["42", "99"], ["42"], ["99"], [("42", 2, "rep"), ("81", 1, ""), ("99", 1, "new")]),
            (464, "Day 3", ["42", "81"], ["42", "81"], [], [("42", 3, "rep"), ("81", 2, "rep"), ("99", 1, "")])]
    cw = 174
    labels = [(204, "daily", "bitmap"), (290, "∩ seen", "repeat +1"), (368, "∪ seen", "first time"),
              (450, "row 7", "counts")]
    for y, a, b in labels:
        s.text(8, y, a, 20, 700, style='font-family="DejaVu Sans"' if "seen" in a and "row" not in a else "")
        s.text(8, y + 24, b, 19, 400, GRAY)
    for x, head, daily, inter, new, after in cols:
        s.rect(x, 176, cw, 366, PANEL, GRAY_L, 1.5, 12)
        s.text(x + cw / 2, 202, head, 21, 700, INK, "middle")
        cx = x + cw / 2

        def row(y, items, stroke, fill):
            if not items:
                s.text(cx, y + 7, "∅", 22, 700, GRAY, "middle")
                return
            n = len(items)
            for k, v in enumerate(items):
                s.chip(cx + (k - (n - 1) / 2) * 62, y, v, 54, 32, fill, stroke, INK, 21, 700)
        row(238, daily, BLUE, BLUE_L)
        s.arrow(cx, 258, cx, 284, GRAY)
        row(306, inter, ORANGE, ORANGE_L)
        s.arrow(cx, 326, cx, 350, GRAY)
        row(372, new, TEAL, TEAL_L)
        s.arrow(cx, 392, cx, 414, GRAY)
        for k, (t, n, kind) in enumerate(after):
            st = {"rep": ORANGE, "new": TEAL, "": GRAY_L}[kind]
            fl = {"rep": ORANGE_L, "new": TEAL_L, "": "#fff"}[kind]
            s.chip(cx, 432 + k * 38, f"{t} ×{n}", 112, 32, fl, st, INK, 20, 700)
    for x in (100 + cw - 28, 282 + cw - 28):
        s.arrow(x + 4, 432, x + 52, 432, BLUE, 3)
    s.text(10, 574, "Persistence = count ÷ total days: 3/3, 2/3, 1/3", 20, 400, GRAY)
    s.text(10, 602, "No counter entry means seen once (×1).", 20, 400, GRAY)
    s.h = 616
    s.save("roaring-persistence.svg")


# --------------------------------------------------------------------------- 3. topological overlap
def topological_overlap():
    s = Svg(540, "Topological overlap of A and B",
            "In a six-node aggregate network, A has neighbors B, C, D and B has neighbors A, C, D. They share "
            "C and D; the union is A, B, C, D, so overlap is 2/4. A CSR inset shows sorted neighbor lists in "
            "one flat array with offsets.")
    s.text(10, 28, "Aggregate network", 21, 700)
    pos = {"A": (90, 90), "B": (230, 90), "C": (34, 180), "D": (286, 180), "F": (90, 270), "E": (230, 270)}
    edges = [("A", "B"), ("A", "C"), ("A", "D"), ("B", "C"), ("B", "D"), ("C", "F"), ("D", "E"), ("E", "F")]
    for a, b in edges:
        if {a, b} == {"A", "B"}:
            col, w = GRAY, 5
        elif "A" in (a, b):
            col, w = BLUE, 4.5
        elif "B" in (a, b):
            col, w = TEAL, 4.5
        else:
            col, w = GRAY_L, 3
        s.line(*pos[a], *pos[b], col, w)
    style = {"A": (BLUE, "#fff", BLUE), "B": (TEAL, "#fff", TEAL), "C": (ORANGE, "#fff", ORANGE),
             "D": (ORANGE, "#fff", ORANGE), "E": ("#fff", INK, GRAY), "F": ("#fff", INK, GRAY)}
    for n, (x, y) in pos.items():
        f, t, st = style[n]
        s.circle(x, y, 24, f, st, 3)
        s.text(x, y + 8, n, 24, 700, t, "middle")

    s.text(340, 28, "Neighbor sets", 21, 700)
    cx = [440, 496, 552, 608]
    for c, n in zip(cx, "ABCD"):
        s.text(c, 68, n, 21, 700, GRAY, "middle")
    s.rect(cx[2] - 28, 78, 112, 116, ORANGE_L, ORANGE, 2.5, 10)
    members = {"N(A)": "BCD", "N(B)": "ACD"}
    for r, (lab, mem) in enumerate(members.items()):
        y = 106 + r * 56
        s.text(332, y + 7, lab, 21, 700, BLUE if r == 0 else TEAL)
        for c, n in zip(cx, "ABCD"):
            if n in mem:
                col = ORANGE if n in "CD" else (BLUE if r == 0 else TEAL)
                s.chip(c, y, n, 46, 38, "#fff", col, INK, 21, 700, sw=3)
            else:
                s.chip(c, y, "", 46, 38, "#fff", GRAY_L, INK, 21, 700, "4 4", 2)
    # shared / union brackets
    s.line(cx[2] - 24, 210, cx[3] + 24, 210, ORANGE, 3)
    s.text((cx[2] + cx[3]) / 2, 236, "shared = 2", 21, 700, ORANGE, "middle")
    s.line(cx[0] - 24, 252, cx[3] + 24, 252, GRAY, 3)
    s.text((cx[0] + cx[3]) / 2, 278, "union = 4", 21, 700, GRAY, "middle")
    s.text(332, 310, "overlap = 2 / 4", 26, 700, INK)

    # CSR inset
    s.rect(10, 336, 620, 204, PANEL, GRAY_L, 1.5, 12)
    s.text(22, 364, "CSR storage", 21, 700)
    s.text(150, 364, "one flat sorted array", 20, 400, GRAY)
    lists = [("A", "BCD"), ("B", "ACD"), ("C", "ABF"), ("D", "ABE"), ("E", "DF"), ("F", "CE")]
    x0, cw, y0 = 86, 33, 380
    s.text(10, y0 + 27, "flat", 20, 700, GRAY)
    s.text(10, y0 + 82, "offsets", 20, 700, GRAY)
    s.text(10, y0 + 116, "node", 20, 700, GRAY)
    k = 0
    off = [0]
    for node, mem in lists:
        for ch in mem:
            x = x0 + k * cw
            sh = ch in "CD" and node in "AB"
            fill = ORANGE_L if sh else ({"A": BLUE_L, "B": TEAL_L}.get(node, "#fff"))
            s.rect(x, y0, cw, 38, fill, GRAY, 1.5)
            s.text(x + cw / 2, y0 + 27, ch, 20, 700, INK, "middle")
            k += 1
        off.append(k)
    for node, a, b in (("A", 0, 3), ("B", 3, 6)):
        s.rect(x0 + a * cw, y0 - 3, (b - a) * cw, 44, "none", BLUE if node == "A" else TEAL, 3.5)
    for o in off:
        x = x0 + o * cw
        s.line(x, y0 + 44, x, y0 + 56, GRAY, 2)
        s.text(x, y0 + 82, str(o), 19, 700, INK, "middle")
    for (node, _), a, b in zip(lists, off, off[1:]):
        s.text(x0 + (a + b) / 2 * cw, y0 + 116, node, 20, 700, {"A": BLUE, "B": TEAL}.get(node, INK), "middle")
    s.text(22, 528, "A and B intersect two sorted slices: 2 common.", 20, 400, GRAY)
    s.h = 556
    s.save("topological-overlap.svg")


encounter_sweep()
roaring_persistence()
topological_overlap()
