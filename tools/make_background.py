"""Generate the reef background as SVG, in the same style as the pufferfish (thick dark outlines,
flat colours).

    python3 tools/make_background.py

Writes art/background/reef.svg (1600x1200, i.e. 4:3 like an iPad), water.svg (world 1), seabed.svg
(world 2) and seacave.svg (world 3). Decoration stays near the
edges and floor so the middle of the arena is clear for the fish.
"""

import math
import random
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "art" / "background" / "reef.svg"
W, H = 1600, 1200
INK = "#2b211e"
LINE = 7

rng = random.Random(4)


def kelp(x0, y0, height, width, sway, colour, dark, phase):
    """A wavy kelp strand: a band around a sine centreline, with leaf blobs."""
    n = 24
    left, right, leaves = [], [], []
    for i in range(n + 1):
        f = i / n
        y = y0 - f * height
        x = x0 + sway * math.sin(phase + f * 5.5) * f
        w = width * (1 - 0.65 * f)
        left.append((x - w / 2, y))
        right.append((x + w / 2, y))
        if i % 4 == 2 and i < n:
            side = 1 if (i // 4) % 2 else -1
            leaves.append((x + side * w * 0.9, y, side))
    pts = left + right[::-1]
    d = "M" + " L".join(f"{x:.1f},{y:.1f}" for x, y in pts) + " Z"
    out = []
    for lx, ly, side in leaves:
        rot = 35 * side
        out.append(
            f'<ellipse cx="{lx:.1f}" cy="{ly:.1f}" rx="{width * 0.75:.1f}" ry="{width * 0.32:.1f}" '
            f'transform="rotate({-rot} {lx:.1f} {ly:.1f})" fill="{colour}" stroke="{INK}" stroke-width="{LINE - 1}"/>'
        )
    out.append(f'<path d="{d}" fill="{colour}" stroke="{INK}" stroke-width="{LINE}" stroke-linejoin="round"/>')
    # a darker stripe down the middle
    mid = [((a[0] + b[0]) / 2, a[1]) for a, b in zip(left, right)]
    md = "M" + " L".join(f"{x:.1f},{y:.1f}" for x, y in mid[:-2])
    out.append(f'<path d="{md}" fill="none" stroke="{dark}" stroke-width="{width * 0.18:.1f}" stroke-linecap="round"/>')
    return "\n".join(out)


def branch_coral(x0, y0, size, colour):
    """Branching coral: thick strokes drawn twice (outline, then colour)."""
    segs = []

    def grow(x, y, ang, length, depth):
        x2 = x + length * math.cos(ang)
        y2 = y + length * math.sin(ang)
        segs.append((x, y, x2, y2, depth))
        if depth < 3:
            for da in (-0.45, 0.4):
                grow(x2, y2, ang + da + rng.uniform(-0.12, 0.12), length * 0.72, depth + 1)

    grow(x0, y0, -math.pi / 2, size, 0)
    out = []
    for colour_, extra in ((INK, LINE * 2), (colour, 0)):
        for x, y, x2, y2, depth in segs:
            w = max(10, 30 - depth * 6) + extra
            out.append(
                f'<line x1="{x:.1f}" y1="{y:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{colour_}" '
                f'stroke-width="{w}" stroke-linecap="round"/>'
            )
    # spots on the branch tips
    for x, y, x2, y2, depth in segs:
        if depth == 3:
            out.append(f'<circle cx="{x2:.1f}" cy="{y2:.1f}" r="3.5" fill="{INK}" opacity="0.5"/>')
    return "\n".join(out)


def brain_coral(cx, cy, rx, ry, colour):
    out = [
        f'<path d="M{cx - rx},{cy} A{rx},{ry} 0 0 1 {cx + rx},{cy} Z" fill="{colour}" stroke="{INK}" '
        f'stroke-width="{LINE}" stroke-linejoin="round"/>'
    ]
    for k in range(1, 4):
        r = k / 4
        pts = []
        for i in range(31):
            t = math.pi + math.pi * i / 30
            wob = 1 + 0.06 * math.sin(i * 1.7 + k)
            pts.append((cx + rx * r * math.cos(t) * wob, cy + ry * r * math.sin(t) * wob))
        out.append(
            '<path d="M' + " L".join(f"{x:.1f},{y:.1f}" for x, y in pts) + f'" fill="none" stroke="{INK}" '
            'stroke-width="4" stroke-linecap="round" opacity="0.6"/>'
        )
    return "\n".join(out)


def fan_coral(cx, cy, r, colour):
    out = [
        f'<path d="M{cx},{cy} L{cx - r},{cy - r * 0.6} A{r},{r} 0 0 1 {cx + r},{cy - r * 0.6} Z" '
        f'fill="{colour}" stroke="{INK}" stroke-width="{LINE}" stroke-linejoin="round"/>'
    ]
    for i in range(7):
        t = math.pi + 0.55 + (math.pi - 1.1) * i / 6
        out.append(
            f'<line x1="{cx}" y1="{cy}" x2="{cx + r * 0.9 * math.cos(t):.1f}" y2="{cy + r * 0.9 * math.sin(t):.1f}" '
            f'stroke="{INK}" stroke-width="3.5" opacity="0.55"/>'
        )
    return "\n".join(out)


def rock(cx, cy, w, h, colour="#7f93a6"):
    d = (
        f"M{cx - w / 2},{cy} C{cx - w / 2},{cy - h} {cx - w / 6},{cy - h * 1.1} {cx + w / 8},{cy - h} "
        f"C{cx + w / 2.2},{cy - h * 0.9} {cx + w / 2},{cy - h / 2} {cx + w / 2},{cy} Z"
    )
    return (
        f'<path d="{d}" fill="{colour}" stroke="{INK}" stroke-width="{LINE}" stroke-linejoin="round"/>'
        f'<path d="M{cx - w / 4},{cy - h * 0.7} q{w / 8},{-h * 0.15} {w / 4},0" fill="none" stroke="white" '
        f'stroke-width="6" stroke-linecap="round" opacity="0.35"/>'
    )


def starfish(cx, cy, r, colour="#f39a4a"):
    pts = []
    for i in range(10):
        t = -math.pi / 2 + i * math.pi / 5
        rr = r if i % 2 == 0 else r * 0.45
        pts.append((cx + rr * math.cos(t), cy + rr * math.sin(t)))
    d = "M" + " L".join(f"{x:.1f},{y:.1f}" for x, y in pts) + " Z"
    return f'<path d="{d}" fill="{colour}" stroke="{INK}" stroke-width="{LINE - 1}" stroke-linejoin="round"/>'


def sand():
    pts = [(0, H)]
    for i in range(41):
        x = W * i / 40
        y = H - 105 + 18 * math.sin(i * 0.7) + 10 * math.sin(i * 1.9)
        pts.append((x, y))
    pts.append((W, H))
    d = "M" + " L".join(f"{x:.1f},{y:.1f}" for x, y in pts) + " Z"
    dots = "".join(
        f'<circle cx="{rng.uniform(0, W):.0f}" cy="{rng.uniform(H - 70, H - 10):.0f}" r="{rng.uniform(2, 4):.1f}" '
        f'fill="#c9a96a"/>'
        for _ in range(70)
    )
    return f'<path d="{d}" fill="#efdca6" stroke="{INK}" stroke-width="{LINE}" stroke-linejoin="round"/>{dots}'


def far_kelp():
    """Distant kelp silhouettes: no outline, a slightly darker water colour, for depth."""
    out = []
    for x in [60, 230, 420, 610, 980, 1180, 1370, 1530]:
        h = rng.uniform(500, 850)
        w = rng.uniform(30, 46)
        pts_l, pts_r = [], []
        ph = rng.uniform(0, 6)
        for i in range(21):
            f = i / 20
            cx = x + 40 * math.sin(ph + f * 5) * f
            ww = w * (1 - 0.6 * f)
            pts_l.append((cx - ww / 2, H - 80 - f * h))
            pts_r.append((cx + ww / 2, H - 80 - f * h))
        d = "M" + " L".join(f"{a:.0f},{b:.0f}" for a, b in pts_l + pts_r[::-1]) + " Z"
        out.append(f'<path d="{d}" fill="#2f8aa0" opacity="0.55"/>')
    return "\n".join(out)


def background(plain=False):
    parts = [
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">',
        "<defs>",
        '<linearGradient id="water" x1="0" y1="0" x2="0" y2="1">'
        '<stop offset="0" stop-color="#6fd0e6"/><stop offset="0.55" stop-color="#3aa3bd"/>'
        '<stop offset="1" stop-color="#2a7f97"/></linearGradient>',
        "</defs>",
        f'<rect width="{W}" height="{H}" fill="url(#water)"/>',
    ]
    # light rays from the surface
    for x, w in [(180, 140), (520, 90), (900, 170), (1320, 110)]:
        parts.append(
            f'<path d="M{x},0 L{x + w},0 L{x + w * 2.2 + 120},{H} L{x + 120},{H} Z" fill="white" opacity="0.07"/>'
        )
    # soft lighter blobs, like the cloud shapes in the reference print
    for cx, cy, r in [(250, 220, 170), (1350, 300, 210), (800, 120, 130), (1100, 620, 160), (380, 700, 150)]:
        parts.append(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="white" opacity="0.06"/>')
    parts.append(far_kelp())
    if plain:
        parts.append("</svg>")
        return "\n".join(parts)
    # kelp near the side edges, behind the sand
    parts.append(kelp(70, H - 60, 760, 46, 40, "#6cbf4a", "#4f9c35", 0.3))
    parts.append(kelp(160, H - 60, 520, 40, 34, "#86cf55", "#5ea83a", 2.0))
    parts.append(kelp(1500, H - 60, 820, 48, 44, "#6cbf4a", "#4f9c35", 1.2))
    parts.append(kelp(1410, H - 60, 480, 38, 30, "#86cf55", "#5ea83a", 3.1))
    parts.append(kelp(760, H - 60, 260, 32, 20, "#86cf55", "#5ea83a", 0.9))
    parts.append(sand())
    # floor decoration
    parts.append(rock(300, H - 70, 170, 95))
    parts.append(branch_coral(470, H - 75, 95, "#f27fa5"))
    parts.append(fan_coral(620, H - 78, 95, "#a77fd6"))
    parts.append(brain_coral(1000, H - 70, 95, 70, "#f5a65b"))
    parts.append(branch_coral(1170, H - 75, 80, "#f5c84c"))
    parts.append(rock(1290, H - 65, 120, 70, "#8aa0b3"))
    parts.append(starfish(860, H - 45, 26))
    parts.append(starfish(1230, H - 30, 20, "#f27fa5"))
    parts.append("</svg>")
    return "\n".join(parts)


def seabed():
    """World 2: close to the sea bed. Corals and kelp rise from the bottom edge (no sand), in slightly
    deeper water. Decoration is kept low and to the sides so the middle stays clear."""
    parts = [
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">',
        "<defs>",
        '<linearGradient id="water" x1="0" y1="0" x2="0" y2="1">'
        '<stop offset="0" stop-color="#4fbad3"/><stop offset="0.6" stop-color="#2e8ca6"/>'
        '<stop offset="1" stop-color="#226f86"/></linearGradient>',
        "</defs>",
        f'<rect width="{W}" height="{H}" fill="url(#water)"/>',
    ]
    for x, w in [(260, 120), (700, 160), (1180, 110)]:
        parts.append(
            f'<path d="M{x},0 L{x + w},0 L{x + w * 2.2 + 120},{H} L{x + 120},{H} Z" fill="white" opacity="0.06"/>'
        )
    for cx, cy, r in [(300, 260, 160), (1250, 330, 200), (820, 140, 120)]:
        parts.append(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="white" opacity="0.05"/>')
    parts.append(far_kelp())
    base = H + 40  # everything grows from just below the bottom edge
    # tall kelp at the sides
    parts.append(kelp(60, base, 980, 50, 44, "#6cbf4a", "#4f9c35", 0.6))
    parts.append(kelp(170, base, 700, 42, 36, "#86cf55", "#5ea83a", 2.3))
    parts.append(kelp(1530, base, 1000, 50, 46, "#6cbf4a", "#4f9c35", 1.5))
    parts.append(kelp(1420, base, 640, 40, 32, "#86cf55", "#5ea83a", 3.4))
    # corals along the bottom edge, kept low
    parts.append(fan_coral(330, H + 30, 120, "#a77fd6"))
    parts.append(branch_coral(520, H + 25, 110, "#f27fa5"))
    parts.append(brain_coral(720, H + 20, 120, 95, "#f5a65b"))
    parts.append(kelp(860, base, 300, 34, 22, "#86cf55", "#5ea83a", 1.1))
    parts.append(branch_coral(990, H + 25, 95, "#f5c84c"))
    parts.append(fan_coral(1170, H + 30, 105, "#f27fa5"))
    parts.append(branch_coral(1290, H + 25, 80, "#a77fd6"))
    parts.append("</svg>")
    return "\n".join(parts)


ROCK = "#5e5878"
ROCK_DARK = "#4a4562"


def wavy_band(points_fn, n, close):
    """A rock edge: points along a wobbly line, closed off along the screen edge."""
    pts = [points_fn(i / n) for i in range(n + 1)]
    d = "M" + " L".join(f"{x:.0f},{y:.0f}" for x, y in pts) + " " + close
    return d


def cave_rocks():
    """Rock ceiling, side walls and floor framing the arena; the middle stays open water."""
    out = []
    r = random.Random(11)
    wob = [r.uniform(-1, 1) for _ in range(80)]

    def w(i, amp):
        return amp * wob[i % len(wob)]

    # ceiling: a band along the top with a lumpy lower edge (stalactites are drawn by the game, so they can fall)
    n = 24
    top = wavy_band(lambda f: (f * W, 58 + 14 * math.sin(f * 17) + w(int(f * n), 6)), n, f"L{W},-10 L0,-10 Z")
    # side walls, lumpy, wider near the bottom
    n2 = 16
    left = wavy_band(lambda f: (40 + 30 * f * f + 14 * math.sin(f * 11) + w(int(f * n2) + 30, 6), f * H), n2,
                     f"L-10,{H} L-10,0 Z")
    right = wavy_band(lambda f: (W - 40 - 30 * f * f - 14 * math.sin(f * 9 + 1) - w(int(f * n2) + 50, 6), f * H), n2,
                      f"L{W + 10},{H} L{W + 10},0 Z")
    for d in (left, right, top):
        out.append(f'<path d="{d}" fill="{ROCK}" stroke="{INK}" stroke-width="{LINE}" stroke-linejoin="round"/>')
    # floor: a row of rounded boulders along the bottom edge
    x = -40
    k = 0
    while x < W + 60:
        bw = r.uniform(150, 260)
        bh = r.uniform(60, 120)
        col = ROCK if k % 2 else ROCK_DARK
        out.append(rock(x + bw / 2, H + 25, bw, bh, col))
        x += bw * 0.78
        k += 1
    # cracks and dark patches on the ceiling for texture
    for cx in [150, 470, 790, 1110, 1430]:
        out.append(f'<path d="M{cx},10 q18,14 6,32" fill="none" stroke="{INK}" stroke-width="5" '
                   f'stroke-linecap="round" opacity="0.5"/>')
    return "\n".join(out)


def glow(cx, cy, r, colour, opacity):
    return (f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="url(#glow-{colour[1:]})" opacity="{opacity}"/>')


def anemone(cx, cy, size, colour, tip):
    """A small glowing sea anemone: a stubby stalk with a crown of round-tipped tentacles."""
    out = [glow(cx, cy - size * 0.6, size * 2.4, tip, 0.5)]
    for i in range(7):
        a = math.radians(-160 + i * 140 / 6)
        x2 = cx + math.cos(a) * size * 1.0
        y2 = cy - size * 0.55 + math.sin(a) * size * 0.9
        out.append(f'<path d="M{cx},{cy - size * 0.45} Q{(cx + x2) / 2},{y2 + size * 0.2} {x2:.0f},{y2:.0f}" '
                   f'fill="none" stroke="{INK}" stroke-width="{size * 0.32 + LINE:.0f}" stroke-linecap="round"/>')
        out.append(f'<path d="M{cx},{cy - size * 0.45} Q{(cx + x2) / 2},{y2 + size * 0.2} {x2:.0f},{y2:.0f}" '
                   f'fill="none" stroke="{colour}" stroke-width="{size * 0.32:.0f}" stroke-linecap="round"/>')
        out.append(f'<circle cx="{x2:.0f}" cy="{y2:.0f}" r="{size * 0.17:.0f}" fill="{tip}" stroke="{INK}" '
                   f'stroke-width="5"/>')
    out.append(f'<path d="M{cx - size * 0.35},{cy + 10} L{cx - size * 0.28},{cy - size * 0.5} '
               f'L{cx + size * 0.28},{cy - size * 0.5} L{cx + size * 0.35},{cy + 10} Z" fill="{colour}" '
               f'stroke="{INK}" stroke-width="{LINE}" stroke-linejoin="round"/>')
    return "\n".join(out)


def seacave():
    """World 3: sea caves. Dark water framed by rock (ceiling, walls, boulders on the floor), lit by glowing
    anemones and specks. The stalactites are drawn by the game, so they can fall."""
    glows = ["#ffd36e", "#8ff0d8", "#ff9ad5"]
    defs = "".join(
        f'<radialGradient id="glow-{c[1:]}"><stop offset="0" stop-color="{c}" stop-opacity="0.9"/>'
        f'<stop offset="1" stop-color="{c}" stop-opacity="0"/></radialGradient>' for c in glows)
    parts = [
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">',
        "<defs>",
        '<linearGradient id="water" x1="0" y1="0" x2="0" y2="1">'
        '<stop offset="0" stop-color="#2b6b8c"/><stop offset="0.55" stop-color="#1f5273"/>'
        '<stop offset="1" stop-color="#173f5c"/></linearGradient>',
        defs,
        "</defs>",
        f'<rect width="{W}" height="{H}" fill="url(#water)"/>',
    ]
    # a soft shaft of light from a hole in the roof
    parts.append(f'<path d="M700,0 L900,0 L1080,{H} L560,{H} Z" fill="white" opacity="0.06"/>')
    # distant cave shapes, no outline, for depth
    r = random.Random(7)
    for cx, cy, rx, ry in [(260, 520, 260, 360), (1360, 560, 280, 380), (800, 1150, 520, 220)]:
        parts.append(f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="#163a55" opacity="0.3"/>')
    # floating glowing specks
    for _ in range(26):
        x, y = r.uniform(120, W - 120), r.uniform(140, H - 160)
        c = r.choice(glows)
        parts.append(glow(round(x), round(y), round(r.uniform(14, 26)), c, 0.35))
        parts.append(f'<circle cx="{x:.0f}" cy="{y:.0f}" r="3" fill="{c}" opacity="0.8"/>')
    parts.append(cave_rocks())
    # glowing anemones on the floor boulders
    parts.append(anemone(300, H - 70, 46, "#e36fae", "#ff9ad5"))
    parts.append(anemone(690, H - 60, 38, "#3fbfa0", "#8ff0d8"))
    parts.append(anemone(1040, H - 72, 50, "#e9a93a", "#ffd36e"))
    parts.append(anemone(1330, H - 62, 40, "#e36fae", "#ff9ad5"))
    parts.append("</svg>")
    return "\n".join(parts)


if __name__ == "__main__":
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(background())
    plain = OUT.with_name("water.svg")  # just the water: gradient, light rays, soft patches, distant kelp
    plain.write_text(background(plain=True))
    sea = OUT.with_name("seabed.svg")  # world 2
    sea.write_text(seabed())
    cave = OUT.with_name("seacave.svg")  # world 3
    cave.write_text(seacave())
    print(OUT, plain, sea, cave)
