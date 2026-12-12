"""Draw the pufferfish as pen-and-fill vector art, following the reference artwork.

    python3 tools/draw_pufferfish.py [--overlay]

Writes art/pufferfish.svg. Shapes are drawn the way the original was: flat colour fills outlined
by one pen (a little thinner than the original's), plus pen strokes for the mouth and gill marks.
Positions and sizes were measured from art/reference/pufferfish_photo.png (see
tools/trace_pufferfish.py), in that photo's crop coordinates (crop origin 420,360 in the photo).
The fish faces left; flip it to face right.
"""

import math
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "art" / "pufferfish.svg"
OUT_ANGRY = ROOT / "art" / "pufferfish_angry.svg"
OUT_DEAD = ROOT / "art" / "pufferfish_dead.svg"  # red crosses for eyes; the game turns it upside down

PEN = 38  # outline width (the original's is ~45-50 in these units)
INK = "#1c1a1f"
CREAM = "#dfe2bd"
MUSTARD = "#dcb766"
GREY = "#c5cbd5"
WHITE = "#f2efe7"
RED = "#e8323c"

# Body: an ellipse; these are the inner edges of the outline.
BODY = (728, 584, 412, 408)  # cx, cy, rx, ry

# Spike tips; the base sits on the body outline either side of the tip's direction.
SPIKES = [
    # (tip x, tip y, half-width of the base in degrees, light inner triangle?)
    (215, 285, 15, False),
    (372, 196, 13, False),
    (512, 62, 13, False),
    (762, 48, 13, False),
    (962, 66, 13, False),
    (1318, 584, 12, True),
    (1268, 842, 13, True),
    (1092, 988, 13, True),
    (906, 1116, 13, True),
    (668, 1150, 13, True),
    (410, 1088, 13, True),
]

# Fin outlines (fill edges), simplified from the photo.
RIGHT_FIN = [(1156, 215), (1132, 223), (1072, 282), (1017, 372), (1017, 386), (1028, 391), (1116, 330),
             (1144, 326), (1160, 339), (1157, 364), (1064, 439), (1060, 452), (1068, 462), (1237, 422),
             (1264, 411), (1278, 393), (1269, 370), (1232, 369), (1212, 357), (1211, 326), (1246, 298),
             (1247, 289), (1183, 289), (1168, 282), (1157, 265), (1162, 226)]
LEFT_FIN = [(98, 644), (89, 656), (93, 670), (153, 716), (147, 759), (173, 773), (186, 790), (185, 838),
            (192, 850), (210, 856), (243, 850), (330, 846), (425, 832), (470, 760), (400, 660), (280, 620),
            (190, 632), (153, 624)]
# The left fin's dark ray, drawn as its own stroke.
LEFT_FIN_RAY = "M345,756 L232,742"
# Mustard patches on the fins: (cx, cy, rx, ry, rotation)
FIN_PATCHES = [(1054, 343, 24, 62, 33), (1115, 426, 33, 60, 58), (204, 681, 28, 66, 143), (279, 782, 36, 42, 132)]

# Mustard back: an ellipse clipped to the body.
BACK = (680, 215, 500, 300, 9)
BACK_SPOTS = [(671, 207, 18, 21, 89), (770, 216, 22, 24, 65), (573, 280, 19, 22, 62), (438, 341, 21, 27, 65),
              (923, 349, 20, 26, 72), (486, 392, 17, 19, 60), (535, 485, 19, 21, 81), (850, 300, 18, 20, 70)]
BELLY_SPOTS = [(889, 519, 19, 34, 68), (971, 527, 16, 22, 47), (907, 796, 23, 36, 55), (792, 843, 18, 27, 87),
               (823, 906, 20, 25, 58), (668, 926, 22, 45, 63)]

MOUTH = (640, 684, 160, 112, -18)
MOUTH_MARK_ANGLE = -15  # degrees; negative = anticlockwise on screen
MOUTH_MARK = (-28, -24, 0.74)  # mark offset x, y from the mouth centre, and its scale  # cx, cy, rx, ry, rotation (fill edge)
FAR_EYE = dict(c=(721, 421), r=(95, 99), pupil=(717, 420, 64), ring=(711, 428, 82))
# Angry eyebrows (angry version only). The eyes are treated as circles; the brows are mirror images
# left-to-right, each placed the same way relative to its own eye circle: (inner dx, inner height
# above the top of the eye, control dx, control height, outer dx, outer height). dx is towards the
# middle of the face for the inner end, away from it for the outer end.
BROW = (75, 10, -15, 62, -110, 95)
RIGHT_BROW_TURN = 25  # degrees anticlockwise (on screen) that the right brow is turned around its eye
LEFT_BROW_EXTRA = 45  # the left (near-eye) brow sticks out this much further at its outer end
NEAR_EYE = dict(c=(348, 573), r=(98, 108), pupil=(331, 568, 64), ring=(325, 577, 84))


def smooth_path(pts):
    """Closed Catmull-Rom spline through the points, as cubic Beziers: a pen-drawn curve."""
    n = len(pts)
    d = f"M{pts[0][0]},{pts[0][1]}"
    for i in range(n):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        d += f" C{c1[0]:.0f},{c1[1]:.0f} {c2[0]:.0f},{c2[1]:.0f} {p2[0]},{p2[1]}"
    return d + "Z"


def on_body(angle, grow=0):
    cx, cy, rx, ry = BODY
    return cx + (rx + grow) * math.cos(angle), cy + (ry + grow) * math.sin(angle)


def spike(tx, ty, half, light):
    cx, cy = BODY[:2]
    a = math.atan2(ty - cy, tx - cx)
    h = math.radians(half)
    b1 = on_body(a - h, -10)
    b2 = on_body(a + h, -10)
    out = (
        f'<path d="M{b1[0]:.0f},{b1[1]:.0f} L{tx},{ty} L{b2[0]:.0f},{b2[1]:.0f} Z" fill="{INK}" stroke="{INK}" '
        f'stroke-width="{PEN:.0f}" stroke-linejoin="round"/>'
    )
    if light:
        # small light triangle in the middle of the spike, as on the lower spikes in the photo
        m1 = on_body(a - h * 0.28, PEN * 1.1)
        m2 = on_body(a + h * 0.28, PEN * 1.1)
        f = 0.42
        bx, by = on_body(a, PEN * 0.9)
        it = (bx + (tx - bx) * f, by + (ty - by) * f)
        out += (
            f'<path d="M{m1[0]:.0f},{m1[1]:.0f} L{it[0]:.0f},{it[1]:.0f} L{m2[0]:.0f},{m2[1]:.0f} Z" fill="{GREY}" '
            f'stroke="{GREY}" stroke-width="6" stroke-linejoin="round"/>'
        )
    return out


def ell(cx, cy, rx, ry, rot=0, **attrs):
    a = " ".join(f'{k.replace("_", "-")}="{v}"' for k, v in attrs.items())
    return f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" transform="rotate({rot} {cx} {cy})" {a}/>'


def eye(e, dead=False):
    (cx, cy), (rx, ry) = e["c"], e["r"]
    px, py, pr = e["pupil"]
    mx, my, mr = e["ring"]
    if dead:
        # a red cross in place of the pupil, outlined in ink like everything else
        a = min(rx, ry) * 0.58
        x = f"M{cx - a:.0f},{cy - a:.0f} L{cx + a:.0f},{cy + a:.0f} M{cx + a:.0f},{cy - a:.0f} L{cx - a:.0f},{cy + a:.0f}"
        return (
            ell(cx, cy, rx, ry, fill=WHITE)
            + f'<path d="{x}" stroke="{INK}" stroke-width="{PEN * 1.3:.0f}" stroke-linecap="round"/>'
            + f'<path d="{x}" stroke="{RED}" stroke-width="{PEN * 0.7:.0f}" stroke-linecap="round"/>'
            + ell(cx, cy, rx + PEN / 2, ry + PEN / 2, fill="none", stroke=INK, stroke_width=PEN)
        )
    return (
        f'<g clip-path="url(#clip{cx})">'
        + ell(cx, cy, rx, ry, fill=WHITE)
        + f'<circle cx="{mx}" cy="{my}" r="{mr}" fill="{MUSTARD}"/>'
        + f'<circle cx="{px}" cy="{py}" r="{pr}" fill="{INK}"/>'
        + "</g>"
        + ell(cx, cy, rx + PEN / 2, ry + PEN / 2, fill="none", stroke=INK, stroke_width=PEN)
    )


def brows():
    """Both brows, each touching the outline of its eye."""
    bw = PEN * 1.35  # brow pen
    d = ""
    # near eye (left): middle of the face is to its right (+x); far eye (right): to its left (-x)
    for e, sgn, extra, turn in ((NEAR_EYE, 1, LEFT_BROW_EXTRA, 0), (FAR_EYE, -1, 0, RIGHT_BROW_TURN)):
        (cx, cy), (rx, ry) = e["c"], e["r"]
        R = max(rx, ry) + PEN  # outer edge of the eye's outline
        top = cy - R
        iu, ih, cu, ch, ou, oh = BROW
        o = ou - extra
        pts = [
            (cx + sgn * iu, top - ih),
            (cx + sgn * cu, top - ch),
            (cx + sgn * o, top - oh - extra * (oh - ih) / (iu - ou)),  # extend along the same slope
        ]
        # turn around the eye centre (negative angle = anticlockwise on screen, y points down)
        t = math.radians(-turn)
        pts = [(cx + (x - cx) * math.cos(t) - (y - cy) * math.sin(t),
                cy + (x - cx) * math.sin(t) + (y - cy) * math.cos(t)) for x, y in pts]
        # slide towards the eye until the brow's edge just touches the eye's outline
        samples = []
        for k in range(41):
            f = k / 40
            x = (1 - f) ** 2 * pts[0][0] + 2 * (1 - f) * f * pts[1][0] + f * f * pts[2][0]
            y = (1 - f) ** 2 * pts[0][1] + 2 * (1 - f) * f * pts[1][1] + f * f * pts[2][1]
            samples.append((math.hypot(x - cx, y - cy), x, y))
        dist, nx_, ny_ = min(samples)
        shift = dist - (R + bw / 2 - 4)  # 4 units of overlap so they visibly join
        ux, uy = (nx_ - cx) / dist, (ny_ - cy) / dist
        pts = [(x - ux * shift, y - uy * shift) for x, y in pts]
        p0, p1, p2 = pts
        d += f"M{p0[0]:.0f},{p0[1]:.0f} Q{p1[0]:.0f},{p1[1]:.0f} {p2[0]:.0f},{p2[1]:.0f} "
    return d.strip()


def fish(shadow=True, angry=False, dead=False):
    cx, cy, rx, ry = BODY
    W = PEN
    body_outline = ell(cx, cy, rx + W / 2, ry + W / 2)
    parts = []
    # Silhouette used for the shadow: everything in ink.
    sil = (
        "".join(spike(*s[:3], False) for s in SPIKES)
        + f'<path d="{smooth_path(RIGHT_FIN)}" stroke="{INK}" stroke-width="{2 * W}" stroke-linejoin="round"/>'
        + f'<path d="{smooth_path(LEFT_FIN)}" stroke="{INK}" stroke-width="{2 * W}" stroke-linejoin="round"/>'
        + ell(cx, cy, rx + W, ry + W)
        + ell(*NEAR_EYE["c"], NEAR_EYE["r"][0] + W, NEAR_EYE["r"][1] + W)
    )
    if shadow:
        parts.append(f'<g id="shadow" fill="#000" opacity="0.25" transform="translate(14,18)">{sil}</g>')

    parts.append("".join(spike(*s[:3], True) for s in SPIKES))  # all spikes: outline with light inside
    # Left fin: behind the body, its base tucked under the body and the near eye so the outlines join.
    d = smooth_path(LEFT_FIN)
    parts.append(f'<clipPath id="fin1"><path d="{d}"/></clipPath>')
    parts.append(f'<path d="{d}" fill="{INK}" stroke="{INK}" stroke-width="{2 * W}" stroke-linejoin="round"/>')
    parts.append(f'<path d="{d}" fill="{CREAM}"/>')
    parts.append('<g clip-path="url(#fin1)">' + "".join(ell(*p, fill=MUSTARD) for p in FIN_PATCHES[2:]) + "</g>")
    parts.append(f'<path d="{LEFT_FIN_RAY}" stroke="{INK}" stroke-width="{W}" stroke-linecap="round"/>')
    # Body: cream, with the mustard back and spots clipped to it, then the outline.
    parts.append(f'<clipPath id="body">{ell(cx, cy, rx, ry)}</clipPath>')
    parts.append(ell(cx, cy, rx, ry, fill=CREAM))
    parts.append(
        '<g clip-path="url(#body)">'
        + ell(*BACK, fill=MUSTARD)
        + "".join(ell(*s, fill=INK) for s in BACK_SPOTS)
        + "".join(ell(*s, fill=MUSTARD) for s in BELLY_SPOTS)
        + "</g>"
    )
    parts.append(ell(cx, cy, rx + W / 2, ry + W / 2, fill="none", stroke=INK, stroke_width=W))
    # Fins: fill, mustard patches clipped to the fin, then the pen outline.
    for i, pts in ((0, RIGHT_FIN),):
        d = smooth_path(pts)
        parts.append(f'<clipPath id="fin{i}"><path d="{d}"/></clipPath>')
        parts.append(f'<path d="{d}" fill="{INK}" stroke="{INK}" stroke-width="{2 * W}" stroke-linejoin="round"/>')
        parts.append(f'<path d="{d}" fill="{CREAM}"/>')
        patches = FIN_PATCHES[:2]
        parts.append(f'<g clip-path="url(#fin{i})">' + "".join(ell(*p, fill=MUSTARD) for p in patches) + "</g>")
    # Gill mark: two thick strokes meeting at the right, grey wedge in the open end.
    parts.append(f'<path d="M918,600 L1000,650 L906,650 Z" fill="{GREY}"/>')
    parts.append(
        f'<path d="M928,590 L1062,660 M908,668 L1072,672" stroke="{INK}" stroke-width="{W * 1.1:.0f}" '
        'stroke-linecap="round"/>'
    )
    # Mouth: grey with outline, and the bone-shaped "Y" mark.
    mx, my, mrx, mry, mrot = MOUTH
    parts.append(f'<clipPath id="clip{mx}">{ell(mx, my, mrx, mry, mrot)}</clipPath>')
    parts.append(ell(mx, my, mrx, mry, mrot, fill=GREY))
    parts.append(
        f'<path transform="translate({MOUTH_MARK[0]} {MOUTH_MARK[1]}) rotate({MOUTH_MARK_ANGLE} {mx} {my}) '
        f'translate({mx} {my}) scale({MOUTH_MARK[2]}) translate({-mx} {-my})" '
        f'd="M{mx - 126},{my - 44} Q{mx - 90},{my} {mx - 122},{my + 44} '
        f'M{mx + 126},{my - 46} Q{mx + 88},{my} {mx + 124},{my + 42} M{mx - 102},{my + 2} Q{mx},{my - 12} {mx + 102},{my + 2}" '
        f'fill="none" stroke="{INK}" stroke-width="{W * 0.9 / MOUTH_MARK[2]:.0f}" '
        'stroke-linecap="round" stroke-linejoin="round"/>'
    )
    parts.append(ell(mx, my, mrx + W / 2, mry + W / 2, mrot, fill="none", stroke=INK, stroke_width=W))
    # Eyes.
    for e in (FAR_EYE, NEAR_EYE):
        (ex, ey), (erx, ery) = e["c"], e["r"]
        parts.append(f'<clipPath id="clip{ex}">{ell(ex, ey, erx, ery)}</clipPath>')
        parts.append(eye(e, dead))
    if angry:
        # Black angry eyebrows: the ends nearest the middle of the face sit lower.
        parts.append(
            f'<path d="{brows()}" fill="none" stroke="{INK}" stroke-width="{W * 1.35:.0f}" '
            'stroke-linecap="round" stroke-linejoin="round"/>'
        )
    return "\n".join(parts)


def svg(overlay=None, angry=False, dead=False):
    x0, y0, w, h = 0, 0, 1370, 1170
    bg = ""
    if overlay:
        bg = f'<image href="{overlay}" width="1370" height="1170"/>'
        body = f'<g opacity="0.55">{fish(False)}</g>'
    else:
        body = fish(angry=angry, dead=dead)
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x0} {y0} {w} {h}" width="{w // 4}" height="{h // 4}">\n'
        "<!-- Drawn by tools/draw_pufferfish.py after art/reference/pufferfish_photo.png. Faces left. -->\n"
        f"{bg}\n{body}\n</svg>\n"
    )


if __name__ == "__main__":
    if "--overlay" in sys.argv:
        # overlay on the cropped photo, for checking positions
        print(svg(overlay=sys.argv[sys.argv.index("--overlay") + 1]))
    else:
        OUT.write_text(svg())
        OUT_ANGRY.write_text(svg(angry=True))
        OUT_DEAD.write_text(svg(dead=True))
        print(OUT, OUT_ANGRY, OUT_DEAD)
