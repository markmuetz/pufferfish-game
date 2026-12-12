"""Generate the pufferfish sprites as SVG, redrawn from art/reference/pufferfish_photo.png.

    python3 tools/make_pufferfish.py

Writes art/pufferfish_happy.svg and art/pufferfish_angry.svg (the angry one has a frown and
angry eyebrows). The SVGs are vector, so the game can draw them at any size (normal fish or a
bigger boss). The fish faces left; flip it horizontally to face right.
"""

import math
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "art" / "attempts"

# Colours sampled by eye from the photo.
INK = "#2b211e"  # outlines, spikes, spots
BACK = "#d8b24c"  # mustard back
BELLY = "#e0e6b8"  # pale green-cream belly
BELLY_SPOT = "#d4aa3c"
MOUTH = "#cdd1db"  # light grey mouth and spike tips
EYE_RING = "#d8b24c"
FIN = "#dfe6b8"

CX, CY, R = 100, 106, 60  # body centre and radius in a 200x200 box
LINE = 8


def spikes():
    """Spikes around the body; the lower ones have a light inner triangle as in the photo."""
    out = []
    # Angles in degrees, 0 = right, 90 = down (SVG y goes down). Gaps left for the two fins.
    angles = [-150, -125, -100, -76, -52, 0, 22, 45, 68, 92, 116, 140, 205]
    for a in angles:
        t = math.radians(a)
        half = math.radians(14)
        b1 = (CX + (R - 6) * math.cos(t - half), CY + (R - 6) * math.sin(t - half))
        b2 = (CX + (R - 6) * math.cos(t + half), CY + (R - 6) * math.sin(t + half))
        tip = (CX + (R + 20) * math.cos(t), CY + (R + 20) * math.sin(t))
        out.append(
            f'<path d="M{b1[0]:.1f},{b1[1]:.1f} L{tip[0]:.1f},{tip[1]:.1f} L{b2[0]:.1f},{b2[1]:.1f} Z" '
            f'fill="{INK}" stroke="{INK}" stroke-width="4" stroke-linejoin="round"/>'
        )
        if 0 < a < 180:  # lower spikes: light inner triangle
            i1 = (CX + (R + 2) * math.cos(t - half * 0.45), CY + (R + 2) * math.sin(t - half * 0.45))
            i2 = (CX + (R + 2) * math.cos(t + half * 0.45), CY + (R + 2) * math.sin(t + half * 0.45))
            it = (CX + (R + 13) * math.cos(t), CY + (R + 13) * math.sin(t))
            out.append(
                f'<path d="M{i1[0]:.1f},{i1[1]:.1f} L{it[0]:.1f},{it[1]:.1f} L{i2[0]:.1f},{i2[1]:.1f} Z" '
                f'fill="{MOUTH}"/>'
            )
    return "\n".join(out)


def fin(x, y, rot, scale=1.0):
    """A fan-shaped fin with a scalloped edge, pointing along +x before rotation."""
    path = (
        "M0,-9 L26,-24 Q35,-19 29,-12 Q39,-7 31,-1 Q39,6 29,11 Q35,18 26,23 L0,9 Z"
    )
    stripe = "M6,-6 L22,-12 L24,-4 L8,0 Z M8,3 L24,6 L22,14 L6,8 Z"
    return (
        f'<g transform="translate({x},{y}) rotate({rot}) scale({scale})">'
        f'<path d="{path}" fill="{FIN}" stroke="{INK}" stroke-width="{LINE * 0.8}" stroke-linejoin="round"/>'
        f'<path d="{stripe}" fill="{BACK}" opacity="0.85"/>'
        f"</g>"
    )


def hatch(x, y, s=7):
    """A little '#' mark like the cross-hatched spots on the back."""
    h = s / 2
    q = s / 6
    return (
        f'<path d="M{x - h},{y - q} H{x + h} M{x - h},{y + q} H{x + h} '
        f'M{x - q},{y - h} V{y + h} M{x + q},{y - h} V{y + h}" stroke="{INK}" stroke-width="1.8"/>'
    )


def eye(x, y, r=22, pupil=10):
    return (
        f'<circle cx="{x}" cy="{y}" r="{r}" fill="white" stroke="{INK}" stroke-width="{LINE}"/>'
        f'<circle cx="{x}" cy="{y}" r="{r - 7}" fill="none" stroke="{EYE_RING}" stroke-width="3"/>'
        f'<circle cx="{x + 1}" cy="{y + 1}" r="{pupil}" fill="{INK}"/>'
    )


def pufferfish(mood):
    near_eye = (56, 100)
    far_eye = (114, 64)
    mouth = (90, 130)

    if mood == "happy":
        expression = (
            f'<path d="M{mouth[0] - 13},{mouth[1] - 4} Q{mouth[0]},{mouth[1] + 14} {mouth[0] + 13},{mouth[1] - 4}" '
            f'fill="none" stroke="{INK}" stroke-width="6" stroke-linecap="round"/>'
        )
        brows = ""
    else:
        expression = (
            f'<path d="M{mouth[0] - 13},{mouth[1] + 8} Q{mouth[0]},{mouth[1] - 8} {mouth[0] + 13},{mouth[1] + 8}" '
            f'fill="none" stroke="{INK}" stroke-width="6" stroke-linecap="round"/>'
        )
        # Angry eyebrows: the ends nearest the middle of the face sit lower.
        brows = (
            f'<path d="M{near_eye[0] - 20},{near_eye[1] - 33} L{near_eye[0] + 16},{near_eye[1] - 21}" '
            f'stroke="{INK}" stroke-width="12" stroke-linecap="round"/>'
            f'<path d="M{far_eye[0] - 16},{far_eye[1] - 21} L{far_eye[0] + 20},{far_eye[1] - 33}" '
            f'stroke="{INK}" stroke-width="12" stroke-linecap="round"/>'
        )

    back_spots = "".join(
        hatch(x, y)
        for x, y in [(80, 58), (92, 76), (74, 74), (142, 86), (130, 96), (104, 92), (148, 72)]
    )
    belly_spots = "".join(
        f'<ellipse cx="{x}" cy="{y}" rx="5" ry="3" transform="rotate({rot} {x} {y})" fill="{BELLY_SPOT}"/>'
        for x, y, rot in [(126, 98, 20), (138, 94, -10), (132, 140, 30), (118, 152, -15), (104, 160, 10), (88, 162, -20), (146, 130, 15)]
    )

    body = f'<circle cx="{CX}" cy="{CY}" r="{R}"'
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200">
<defs>
  <clipPath id="body"><circle cx="{CX}" cy="{CY}" r="{R}"/></clipPath>
</defs>
<!-- spikes and fins sit behind the body -->
{spikes()}
{fin(146, 74, -38)}
{fin(52, 136, 160, 0.95)}
<!-- body: belly colour with the mustard back clipped over it -->
{body} fill="{BELLY}"/>
<g clip-path="url(#body)">
  <ellipse cx="96" cy="62" rx="78" ry="44" transform="rotate(-8 96 62)" fill="{BACK}"/>
  {back_spots}
  {belly_spots}
</g>
{body} fill="none" stroke="{INK}" stroke-width="{LINE}"/>
<!-- gill mark -->
<path d="M163,114 L145,125 L163,135" fill="{MOUTH}" stroke="{INK}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/>
<!-- mouth -->
<circle cx="{mouth[0]}" cy="{mouth[1]}" r="23" fill="{MOUTH}" stroke="{INK}" stroke-width="{LINE}"/>
{expression}
<!-- eyes -->
{eye(*far_eye)}
{eye(*near_eye)}
{brows}
</svg>
"""


if __name__ == "__main__":
    for mood in ("happy", "angry"):
        path = OUT / f"old_simple_{mood}.svg"
        path.write_text(pufferfish(mood))
        print(path)
