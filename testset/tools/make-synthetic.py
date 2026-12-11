#!/usr/bin/env python3
"""Generate SYNTHETIC whiteboard photos for BoardSnap (not real photos).

Usage: python3 testset/tools/make-synthetic.py --fonts /usr/share/fonts --out samples
Writes synthetic-board-01.jpg, synthetic-board-02.jpg and synthetic-labels.json
(true board corners, TL,TR,BR,BL, in output pixel coordinates; the drawn text).
Fixed seed => byte-reproducible output for the same Pillow/numpy versions.
"""
import argparse, json, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

SEED = 2840
OUT_W, OUT_H = 1600, 1200          # long side 1600 px
BOARD_W, BOARD_H = 1500, 950       # flat board before the perspective warp

INK = {"blue": (25, 55, 150), "red": (185, 35, 40), "green": (20, 120, 60), "black": (35, 35, 40)}


def find_font(root, name):
    for d, _, files in os.walk(root):
        if name in files:
            return os.path.join(d, name)
    raise SystemExit(f"font {name} not found under {root}")


def persp_coeffs(dst, src):
    """Coefficients for Image.transform(PERSPECTIVE): maps output (dst) pts to input (src) pts."""
    A, b = [], []
    for (x, y), (u, v) in zip(dst, src):
        A.append([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.append(u)
        A.append([0, 0, 0, x, y, 1, -v * x, -v * y]); b.append(v)
    return np.linalg.solve(np.array(A, float), np.array(b, float)).tolist()


def marker(draw, xy, text, font, colour):
    # slight double stroke to look like marker ink
    x, y = xy
    draw.text((x, y), text, font=font, fill=colour)
    draw.text((x + 1, y + 1), text, font=font, fill=colour)


def board_notes(fonts, rng):
    img = Image.new("RGB", (BOARD_W, BOARD_H), (244, 245, 243))
    d = ImageDraw.Draw(img)
    big, mid = fonts["big"], fonts["mid"]
    lines = [("Lecture 7 - Sorting", "blue", big),
             ("1. Bubble sort: O(n^2)", "black", mid),
             ("2. Merge sort: O(n log n)", "black", mid),
             ("3. Quick sort: pivot + split", "black", mid),
             ("Exam review Monday", "red", mid)]
    y = 60
    for text, col, f in lines:
        marker(d, (80 + int(rng.integers(-6, 7)), y), text, f, INK[col]); y += 120 if f is big else 105
    # small diagram: array boxes with arrow
    x0, y0 = 120, 640
    for i, v in enumerate(["5", "2", "9", "1"]):
        d.rectangle([x0 + i * 110, y0, x0 + i * 110 + 95, y0 + 95], outline=INK["green"], width=6)
        marker(d, (x0 + i * 110 + 30, y0 + 20), v, mid, INK["green"])
    d.line([x0 + 480, y0 + 48, x0 + 700, y0 + 48], fill=INK["red"], width=7)
    d.polygon([(x0 + 700, y0 + 28), (x0 + 740, y0 + 48), (x0 + 700, y0 + 68)], fill=INK["red"])
    marker(d, (x0 + 770, y0 + 15), "sorted", mid, INK["green"])
    text = [t for t, _, _ in lines] + ["5 2 9 1", "sorted"]
    return img, text


def board_plan(fonts, rng):
    img = Image.new("RGB", (BOARD_W, BOARD_H), (241, 243, 244))
    d = ImageDraw.Draw(img)
    big, mid = fonts["big"], fonts["mid"]
    marker(d, (90, 50), "Project plan", big, INK["black"])
    items = [("Week 1: collect photos", "blue"), ("Week 2: build detector", "blue"),
             ("Week 3: test + write up", "red")]
    y = 190
    for t, c in items:
        d.ellipse([90, y + 18, 118, y + 46], fill=INK[c])
        marker(d, (140, y), t, mid, INK[c]); y += 110
    # flow diagram: three boxes with arrows
    labels = ["Photo", "Flatten", "Text"]
    for i, t in enumerate(labels):
        x = 110 + i * 440
        d.rounded_rectangle([x, 620, x + 300, 770], radius=18, outline=INK["green"], width=7)
        marker(d, (x + 50, 665), t, mid, INK["green"])
        if i < 2:
            d.line([x + 310, 695, x + 420, 695], fill=INK["red"], width=7)
            d.polygon([(x + 420, 673), (x + 440, 695), (x + 420, 717)], fill=INK["red"])
    text = ["Project plan"] + [t for t, _ in items] + labels
    return img, text


def photograph(board, corners_out, seed, glare_xy, shadow_dir, bg):
    rng = np.random.default_rng(seed)
    # wall background with gradient + noise
    yy, xx = np.mgrid[0:OUT_H, 0:OUT_W].astype(np.float32)
    wall = np.zeros((OUT_H, OUT_W, 3), np.float32)
    for c in range(3):
        wall[..., c] = bg[c] * (0.85 + 0.25 * xx / OUT_W)
    canvas = Image.fromarray(np.clip(wall, 0, 255).astype(np.uint8))
    # board with frame (aluminium) added before the warp
    framed = Image.new("RGB", (BOARD_W + 60, BOARD_H + 60), (150, 152, 156))
    framed.paste(board, (30, 30))
    fw, fh = framed.size
    # corners_out are the OUTER frame corners in the photo; the board (inner) corners are computed
    src = [(0, 0), (fw, 0), (fw, fh), (0, fh)]
    co = [tuple(map(float, p)) for p in corners_out]
    coeffs = persp_coeffs(co, src)
    mask = Image.new("L", (fw, fh), 255)
    warped = framed.transform((OUT_W, OUT_H), Image.PERSPECTIVE, coeffs, Image.BICUBIC)
    wmask = mask.transform((OUT_W, OUT_H), Image.PERSPECTIVE, coeffs, Image.BILINEAR)
    canvas.paste(warped, (0, 0), wmask)
    arr = np.asarray(canvas).astype(np.float32)
    m = (np.asarray(wmask).astype(np.float32) / 255.0)[..., None]
    # shadow gradient across the board
    g = (xx / OUT_W) * shadow_dir[0] + (yy / OUT_H) * shadow_dir[1]
    arr *= (1 - 0.28 * g[..., None] * m)
    # mild glare: soft elliptical bright spot on the board
    gx, gy = glare_xy
    glare = np.exp(-(((xx - gx) / 260) ** 2 + ((yy - gy) / 150) ** 2))
    arr += 55 * glare[..., None] * m
    arr += rng.normal(0, 2.5, arr.shape)  # sensor noise
    img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.7))
    return img


def inner_corners(outer):
    """Board (writable area) corners: invert frame margin 30/(BOARD+60) via bilinear interpolation."""
    fw, fh = BOARD_W + 60, BOARD_H + 60
    # perspective-correct: map inner frame points through the same homography
    src = [(0, 0), (fw, 0), (fw, fh), (0, fh)]
    c = persp_coeffs(src, [tuple(map(float, p)) for p in outer])  # src->out mapping
    def fwd(x, y):
        den = c[6] * x + c[7] * y + 1
        return [(c[0] * x + c[1] * y + c[2]) / den, (c[3] * x + c[4] * y + c[5]) / den]
    return [fwd(30, 30), fwd(fw - 30, 30), fwd(fw - 30, fh - 30), fwd(30, fh - 30)]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--fonts", default="/usr/share/fonts")
    ap.add_argument("--out", default="samples")
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    f_bold = find_font(a.fonts, "DejaVuSans-Bold.ttf")
    f_obl = find_font(a.fonts, "FreeSansBoldOblique.ttf")
    rng = np.random.default_rng(SEED)
    specs = [
        dict(name="synthetic-board-01.jpg", maker=board_notes, fonts=(f_bold, f_bold),
             outer=[(210, 170), (1390, 110), (1450, 1010), (150, 930)], glare=(1050, 330),
             shadow=(0.9, 0.2), bg=(92, 84, 76), seed=SEED + 1,
             desc="Lecture notes + array diagram, viewed from the left (about 15 deg)"),
        dict(name="synthetic-board-02.jpg", maker=board_plan, fonts=(f_obl, f_obl),
             outer=[(120, 120), (1500, 215), (1440, 1050), (170, 960)], glare=(520, 820),
             shadow=(-0.7, 0.6), bg=(70, 78, 88), seed=SEED + 2,
             desc="Project plan + flow diagram, viewed from the right and slightly above (about 25 deg)"),
    ]
    labels = {"synthetic": True, "seed": SEED, "corner_order": "TL,TR,BR,BL", "images": []}
    for s in specs:
        fonts = {"big": ImageFont.truetype(s["fonts"][0], 92), "mid": ImageFont.truetype(s["fonts"][1], 70)}
        board, text = s["maker"](fonts, rng)
        img = photograph(board, s["outer"], s["seed"], s["glare"], s["shadow"], s["bg"])
        path = os.path.join(a.out, s["name"])
        for q in (88, 80, 72, 64):
            img.save(path, "JPEG", quality=q, optimize=True)
            if os.path.getsize(path) <= 400 * 1024:
                break
        corners = [[round(x, 1), round(y, 1)] for x, y in inner_corners(s["outer"])]
        labels["images"].append({"file": s["name"], "width": OUT_W, "height": OUT_H, "corners": corners,
                                 "text": " | ".join(text), "description": s["desc"],
                                 "jpeg_quality": q, "synthetic": True})
        print(path, os.path.getsize(path), "bytes, quality", q)
    with open(os.path.join(a.out, "synthetic-labels.json"), "w") as f:
        json.dump(labels, f, indent=2)


if __name__ == "__main__":
    main()
