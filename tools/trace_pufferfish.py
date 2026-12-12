# /// script
# dependencies = ["opencv-python-headless", "numpy"]
# ///
"""Trace the reference photo into a flat-colour vector pufferfish that follows the artwork closely.

    uv run tools/trace_pufferfish.py

Reads art/reference/pufferfish_photo.png and writes art/pufferfish.svg (plus a PNG preview).

How: smooth away the fabric texture, give each pixel the nearest of a few reference colours (ink,
background, cream, mustard, grey), clean each colour region, and turn it into smooth vector outlines.
Colours are then replaced by clean, slightly brighter versions (the photo is shaded). The cross-hatched
back spots are redrawn as crisp '#' marks, and the eye whites get their own colour.
"""

from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "art" / "reference" / "pufferfish_photo.png"
OUT = ROOT / "art" / "attempts" / "traced.svg"

# Crop of the photo that holds the fish (x0, y0, x1, y1).
CROP = (420, 360, 1790, 1530)

# Reference colours as they appear in the photo (from k-means on the crop), by class.
PHOTO = {
    "ink": ["#1d1f26", "#303135", "#0a0d12", "#4f4643"],
    "bg": ["#718696", "#224a5c", "#5f7381", "#3f6070"],
    "cream": ["#bcba9f"],
    "mustard": ["#c8ad72", "#9e8d68"],
    "grey": ["#a3adb4"],
}

# Clean colours used in the sprite.
CLEAN = {
    "ink": "#1c1a1f",
    "cream": "#dfe2bd",
    "mustard": "#dcb766",
    "grey": "#c5cbd5",
    "white": "#f2efe7",
    "shadow": "#000000",
}

# Approximate eye centres in crop pixels: cream regions near these are eye whites.
EYES = [(712, 411), (336, 562)]


def hex_bgr(h):
    return [int(h[5:7], 16), int(h[3:5], 16), int(h[1:3], 16)]


def classify(img):
    sm = cv2.bilateralFilter(cv2.medianBlur(img, 9), 9, 40, 9)
    lab = cv2.cvtColor(sm, cv2.COLOR_BGR2LAB).reshape(-1, 3).astype(np.float32)
    names, refs = [], []
    for name, cols in PHOTO.items():
        for c in cols:
            names.append(name)
            refs.append(hex_bgr(c))
    ref_lab = cv2.cvtColor(np.array([refs], np.uint8), cv2.COLOR_BGR2LAB)[0].astype(np.float32)
    d = ((lab[:, None, :] - ref_lab[None, :, :]) ** 2).sum(-1)
    idx = d.argmin(1).reshape(sm.shape[:2])
    out = {n: np.isin(idx, [i for i, m in enumerate(names) if m == n]) for n in PHOTO}
    # The fabric's shadow around the fish is dark but blue; the ink is neutral. (OpenCV 8-bit Lab:
    # 128 = neutral, b < 128 = blue.)
    blue = lab[:, 2].reshape(sm.shape[:2]) < 120
    out["bg"] |= out["ink"] & blue
    out["ink"] &= ~blue
    return out


def disk(r):
    return cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))


def clean(mask, r, smooth=None):
    m = mask.astype(np.uint8) * 255
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, disk(r))
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, disk(r))
    s = smooth if smooth is not None else r
    m = cv2.GaussianBlur(m.astype(np.float32), (0, 0), s)
    return m > 127


def components(mask, min_area):
    n, lab, stats, cents = cv2.connectedComponentsWithStats(mask.astype(np.uint8), 8)
    return [(lab == i, stats[i, cv2.CC_STAT_AREA], cents[i]) for i in range(1, n) if stats[i, cv2.CC_STAT_AREA] >= min_area]


def keep(mask, min_area):
    out = np.zeros_like(mask)
    for m, _, _ in components(mask, min_area):
        out |= m
    return out


def fill_holes(mask):
    m = mask.astype(np.uint8) * 255
    h, w = m.shape
    flood = m.copy()
    cv2.floodFill(flood, np.zeros((h + 2, w + 2), np.uint8), (0, 0), 255)
    return mask | (flood == 0)


def to_path(mask, eps=0.9):
    """Mask -> SVG path data (outer outlines and holes; use fill-rule evenodd)."""
    cs, _ = cv2.findContours(mask.astype(np.uint8), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    parts = []
    for c in cs:
        if len(c) < 8:
            continue
        p = c[:, 0, :].astype(np.float32)
        # circular moving average to remove pixel steps
        k = 5
        pad = np.concatenate([p[-k:], p, p[:k]])
        ker = np.ones(2 * k + 1) / (2 * k + 1)
        p = np.stack([np.convolve(pad[:, 0], ker, "valid"), np.convolve(pad[:, 1], ker, "valid")], 1)
        p = cv2.approxPolyDP(p.reshape(-1, 1, 2).astype(np.float32), eps, True)[:, 0, :]
        if len(p) < 3:
            continue
        parts.append("M" + " ".join(f"{x:.1f},{y:.1f}" for x, y in p) + "Z")
    return "".join(parts)


def hatch(cx, cy, size, angle):
    """A '#' mark of three lines each way, as on the photo's back spots."""
    t = np.radians(angle)
    ux, uy = np.cos(t), np.sin(t)
    vx, vy = -uy, ux
    h = size / 2
    lines = []
    for o in (-size / 3, 0, size / 3):
        for (ax, ay, bx, by) in ((ux, uy, vx, vy), (vx, vy, ux, uy)):
            x0, y0 = cx + ax * o - bx * h, cy + ay * o - by * h
            x1, y1 = cx + ax * o + bx * h, cy + ay * o + by * h
            lines.append(f"M{x0:.1f},{y0:.1f}L{x1:.1f},{y1:.1f}")
    return f'<path d="{"".join(lines)}" stroke="{CLEAN["ink"]}" stroke-width="{size * 0.14:.1f}" stroke-linecap="round"/>'


def main():
    img = cv2.imread(str(SRC))
    x0, y0, x1, y1 = CROP
    img = img[y0:y1, x0:x1]
    cls = classify(img)

    # Whole fish: everything that isn't background.
    sil = clean(~cls["bg"], 6, 4)
    sil = fill_holes(keep(sil, 50000))
    sil = clean(sil, 3, 3)

    grey = keep(clean(cls["grey"], 3) & sil, 150)
    cream = keep(clean(cls["cream"], 4) & sil, 400)
    mustard_raw = clean(cls["mustard"], 3) & sil

    # Eye whites: light (cream or grey) regions near the eye centres; the photo's whites fall
    # between those two classes.
    light = keep(clean(cls["cream"] | cls["grey"], 3) & sil, 200)
    white = np.zeros_like(cream)
    for m, area, (cx, cy) in components(light, 200):
        if any(np.hypot(cx - ex, cy - ey) < 120 for ex, ey in EYES):
            white |= m
    cream &= ~white
    grey &= ~white

    # Back spots: small holes in the mustard back become '#' marks.
    filled = fill_holes(mustard_raw)
    hatches = []
    for m, area, (cx, cy) in components(filled & ~mustard_raw, 300):
        if area < 4000 and not any(np.hypot(cx - ex, cy - ey) < 140 for ex, ey in EYES):
            hatches.append((cx, cy, np.sqrt(area) * 1.05))
            mustard_raw |= m
    mustard = keep(mustard_raw, 250)

    # Tight bounds with a margin for the shadow.
    ys, xs = np.nonzero(sil)
    pad = 30
    bx0, by0, bx1, by1 = xs.min() - pad, ys.min() - pad, xs.max() + pad, ys.max() + pad
    w, h = bx1 - bx0, by1 - by0

    layers = [
        (sil, CLEAN["ink"]),
        (cream, CLEAN["cream"]),
        (white, CLEAN["white"]),
        (mustard, CLEAN["mustard"]),
        (grey, CLEAN["grey"]),
    ]
    sil_d = to_path(sil)
    body = "\n".join(
        f'  <path fill="{col}" fill-rule="evenodd" d="{to_path(m)}"/>' for m, col in layers
    )
    marks = "\n".join("  " + hatch(cx, cy, s, -12) for cx, cy, s in hatches)
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="{bx0} {by0} {w} {h}" width="{w // 4}" height="{h // 4}">
<!-- Traced from art/reference/pufferfish_photo.png by tools/trace_pufferfish.py. Faces left; flip to face right. -->
<g id="shadow" opacity="0.28" transform="translate(14,18)">
  <path fill="{CLEAN["shadow"]}" d="{sil_d}"/>
</g>
<g id="fish">
{body}
{marks}
</g>
</svg>
"""
    OUT.write_text(svg)
    print(OUT, f"{len(hatches)} hatch marks, {len(svg) // 1024} KiB")


if __name__ == "__main__":
    main()
