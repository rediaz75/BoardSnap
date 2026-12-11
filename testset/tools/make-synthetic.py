#!/usr/bin/env python3
"""Generate SYNTHETIC whiteboard photos with exact ground truth.

Every image made here is labelled "synthetic" in labels.json and on the
How-it-works page. They top up (never replace) the owner's real photos.

How a photo is faked:
  1. Draw a flat whiteboard (frame, faint ghosting from old erasing, marker
     text in 1-3 colours using open-licence handwriting fonts, sometimes a
     small diagram).
  2. Warp it with a known perspective transform into a wall scene, so the
     true board corners are known exactly.
  3. Add a lighting gradient (shadow), a glare blob, a colour cast, sensor
     noise, slight blur and JPEG compression.

Usage:
  python3 make-synthetic.py --fonts <dir with .ttf> --out <dir> --n 25 --seed 7
Fonts used (SIL Open Font License, from github.com/google/fonts):
  Caveat, Patrick Hand, Kalam, Architects Daughter, Permanent Marker.
"""
import argparse, json, math, os, random
import numpy as np
import cv2
from PIL import Image, ImageDraw, ImageFont

LINES = [
    "Chapter 5 review", "Exam on Friday", "Read pages 40 to 52", "Homework due Monday",
    "Photosynthesis", "light plus water makes sugar", "Newton second law", "Force equals mass times acceleration",
    "Office hours Tuesday 2 pm", "Group project outline", "Step 1 collect data", "Step 2 clean the data",
    "Step 3 train the model", "Key terms", "mitosis and meiosis", "supply and demand",
    "Quiz next week", "Bring your laptop", "Lab report due Thursday", "Main idea", "Edge detection",
    "Perspective transform", "Adaptive threshold", "Questions for next class", "Final project ideas",
    "Agenda", "Introductions", "Budget review", "Next steps", "Action items", "Thesis statement",
    "Three types of rock", "igneous sedimentary metamorphic", "The water cycle", "evaporation and condensation",
]
COLOURS = {  # typical dry-erase marker colours (RGB)
    "black": (35, 38, 45), "blue": (25, 70, 180), "red": (190, 35, 40), "green": (25, 120, 60),
}
FONT_FILES = ["Kalam-Regular.ttf", "Kalam-Bold.ttf", "PatrickHand-Regular.ttf",
              "ArchitectsDaughter-Regular.ttf", "PermanentMarker-Regular.ttf", "Caveat%5Bwght%5D.ttf"]


def draw_board(rng, fonts_dir, bw, bh, cond):
    """Return (RGB board image, ground-truth text, list of colours used, font name)."""
    surf = np.full((bh, bw, 3), (243, 245, 242), np.uint8)
    img = Image.fromarray(surf)
    d = ImageDraw.Draw(img)
    # ghosting: faint smudges left by old erasing
    for _ in range(rng.randint(3, 9) if "ghosting" in cond else rng.randint(0, 2)):
        x, y = rng.randint(0, bw), rng.randint(0, bh)
        w, h = rng.randint(120, 500), rng.randint(30, 90)
        g = rng.randint(215, 232)
        d.ellipse([x, y, x + w, y + h], fill=(g, g + 2, g + 4))
    img = Image.fromarray(cv2.GaussianBlur(np.array(img), (0, 0), 12))
    d = ImageDraw.Draw(img)

    font_name = rng.choice(FONT_FILES if "messy" in cond else FONT_FILES[:4])
    n_colours = 1 if "1-colour" in cond else rng.choice([2, 3])
    palette = ["black", "blue", "red", "green"]
    rng.shuffle(palette)
    used = palette[:n_colours]
    n_lines = rng.randint(3, 6)
    lines = rng.sample(LINES, n_lines)
    size = rng.randint(int(bh / 13), int(bh / 9.5))
    y = int(bh * 0.07)
    text_lines = []
    for i, line in enumerate(lines):
        font = ImageFont.truetype(os.path.join(fonts_dir, font_name), size if i else int(size * 1.2))
        colour = COLOURS[used[i % n_colours]]
        x = int(bw * rng.uniform(0.05, 0.12)) + (int(bw * 0.04) if (i and rng.random() < 0.3) else 0)
        tw = d.textlength(line, font=font)
        if x + tw > bw * 0.95:  # shrink long lines to fit
            font = ImageFont.truetype(os.path.join(fonts_dir, font_name), int(font.size * (bw * 0.88 - x) / tw))
        # draw each line on its own layer, slightly rotated (people do not write straight)
        layer = Image.new("RGBA", (bw, bh), (0, 0, 0, 0))
        ld = ImageDraw.Draw(layer)
        stroke = 1 if "messy" not in cond else 0
        ld.text((x, y), line, font=font, fill=colour + (255,), stroke_width=stroke, stroke_fill=colour + (255,))
        ang = rng.uniform(-2.5, 2.5) if "messy" not in cond else rng.uniform(-6, 6)
        layer = layer.rotate(ang, center=(x, y + font.size / 2), resample=Image.BICUBIC)
        img.paste(layer, (0, 0), layer)
        text_lines.append(line)
        y += int(font.size * rng.uniform(1.35, 1.6))
        if y > bh * 0.86:
            break
    if "diagram" in cond and y < bh * 0.7:
        c = COLOURS[used[-1]]
        bx, by = int(bw * 0.55), int(max(y, bh * 0.6))
        d.rectangle([bx, by, bx + 160, by + 90], outline=c, width=6)
        d.line([bx + 160, by + 45, bx + 300, by + 45], fill=c, width=6)
        d.polygon([(bx + 300, by + 30), (bx + 330, by + 45), (bx + 300, by + 60)], fill=c)
        d.ellipse([bx + 340, by, bx + 450, by + 90], outline=c, width=6)
    return np.array(img), "\n".join(text_lines), used, font_name.split("%")[0].replace(".ttf", "")


def make_scene(rng, W, H, cond):
    top = np.array([rng.randint(150, 215), rng.randint(145, 205), rng.randint(130, 195)], np.float32)
    bottom = top * rng.uniform(0.7, 0.9)
    t = np.linspace(0, 1, H, dtype=np.float32)[:, None, None]
    scene = (top * (1 - t) + bottom * t) * np.ones((1, W, 1), np.float32)
    scene = scene.astype(np.uint8)
    for _ in range(rng.randint(0, 3)):  # posters / doors / clutter on the wall
        x, y = rng.randint(0, W - 200), rng.randint(0, H - 300)
        cv2.rectangle(scene, (x, y), (x + rng.randint(80, 260), y + rng.randint(120, 320)),
                      tuple(int(v) for v in np.random.randint(40, 230, 3)), -1)
    return scene


def quad_for(rng, W, H, cond):
    """Destination corners (TL, TR, BR, BL) of the board's writing surface."""
    cover = rng.uniform(0.62, 0.86)
    bw = W * cover
    bh = bw / rng.uniform(1.45, 1.75)
    cx, cy = W / 2 + rng.uniform(-0.06, 0.06) * W, H / 2 + rng.uniform(-0.05, 0.05) * H
    angle = 0
    for c in cond:
        if c.startswith("angle-"):
            angle = int(c.split("-")[1])
    s = math.sin(math.radians(angle))
    shrink = 1 - 0.55 * s  # far side looks shorter
    side = rng.choice([-1, 1])
    tl = [cx - bw / 2, cy - bh / 2]; tr = [cx + bw / 2, cy - bh / 2]
    br = [cx + bw / 2, cy + bh / 2]; bl = [cx - bw / 2, cy + bh / 2]
    if angle:
        if side > 0:  # right side farther
            tr = [cx + bw / 2 * (1 - 0.3 * s), cy - bh / 2 * shrink]; br = [cx + bw / 2 * (1 - 0.3 * s), cy + bh / 2 * shrink]
        else:
            tl = [cx - bw / 2 * (1 - 0.3 * s), cy - bh / 2 * shrink]; bl = [cx - bw / 2 * (1 - 0.3 * s), cy + bh / 2 * shrink]
    q = np.array([tl, tr, br, bl], np.float32)
    q += np.random.uniform(-0.012, 0.012, q.shape).astype(np.float32) * W  # hand-held jitter
    if "cut-off" in cond:  # board runs off the photo
        q[:, 0] += W * 0.22 * side
    return q


def light(rng, img, cond):
    H, W = img.shape[:2]
    f = img.astype(np.float32)
    # lighting gradient (shadow from one side)
    ang = rng.uniform(0, 2 * math.pi)
    xx, yy = np.meshgrid(np.linspace(-1, 1, W), np.linspace(-1, 1, H))
    g = (xx * math.cos(ang) + yy * math.sin(ang))
    depth = 0.45 if "shadow" in cond else 0.15
    shade = 1 - depth * (g - g.min()) / (g.max() - g.min())
    if "dim" in cond:
        shade *= 0.55
    f *= shade[..., None]
    # glare blob from ceiling lights
    if "glare" in cond:
        for _ in range(rng.randint(1, 2)):
            gx, gy = rng.uniform(0.25, 0.75) * W, rng.uniform(0.15, 0.5) * H
            sx, sy = rng.uniform(0.08, 0.18) * W, rng.uniform(0.05, 0.12) * H
            blob = np.exp(-(((np.arange(W)[None] - gx) / sx) ** 2 + ((np.arange(H)[:, None] - gy) / sy) ** 2))
            f += (rng.uniform(70, 140) * blob)[..., None]
    # warm/cool colour cast
    cast = np.array([rng.uniform(0.92, 1.05), 1.0, rng.uniform(0.85, 1.02)], np.float32)
    f *= cast
    f += np.random.normal(0, 4 if "dim" not in cond else 8, f.shape)
    f = np.clip(f, 0, 255).astype(np.uint8)
    k = rng.choice([0, 0, 3]) if "blur" not in cond else 7
    if k:
        f = cv2.GaussianBlur(f, (k, k), 0)
    return f


CONDITION_PLAN = [
    ["straight", "1-colour"], ["angle-20", "glare"], ["angle-40"], ["straight", "shadow"],
    ["angle-20", "dim"], ["straight", "glare", "ghosting"], ["angle-40", "shadow", "glare"],
    ["straight", "diagram"], ["angle-20", "messy"], ["straight", "messy", "1-colour"],
    ["angle-40", "dim", "glare"], ["straight", "cut-off"], ["angle-20", "ghosting", "diagram"],
    ["straight", "blur"], ["angle-20", "shadow"], ["angle-40", "messy", "shadow"],
    ["straight", "glare"], ["angle-20", "1-colour"], ["straight", "dim", "shadow"],
    ["angle-40", "ghosting"], ["angle-20", "glare", "diagram"], ["straight", "messy", "glare"],
    ["angle-40", "cut-off"], ["straight", "1-colour", "ghosting"], ["angle-20", "blur", "glare"],
]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--fonts", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--n", type=int, default=25)
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--prefix", default="synthetic")
    a = ap.parse_args()
    rng = random.Random(a.seed)
    np.random.seed(a.seed)
    os.makedirs(a.out, exist_ok=True)
    labels = []
    W, H = 2000, 1500
    for i in range(a.n):
        cond = CONDITION_PLAN[i % len(CONDITION_PLAN)]
        q = quad_for(rng, W, H, cond)
        bw, bh = 1600, int(1600 / 1.6)
        board, text, used, font = draw_board(rng, a.fonts, bw, bh, cond)
        # frame: 3 % border of brushed aluminium around the writing surface
        fr = int(bw * 0.03)
        framed = np.full((bh + 2 * fr, bw + 2 * fr, 3), 165, np.uint8)
        framed[:, :, :] = np.linspace(185, 140, bh + 2 * fr, dtype=np.float32)[:, None, None].astype(np.uint8)
        framed[fr:fr + bh, fr:fr + bw] = board
        # map the framed board so that its *surface* lands on q
        src_surface = np.array([[fr, fr], [fr + bw, fr], [fr + bw, fr + bh], [fr, fr + bh]], np.float32)
        M = cv2.getPerspectiveTransform(src_surface, q)
        scene = make_scene(rng, W, H, cond)
        warped = cv2.warpPerspective(framed, M, (W, H), flags=cv2.INTER_LINEAR)
        mask = cv2.warpPerspective(np.full(framed.shape[:2], 255, np.uint8), M, (W, H))
        scene[mask > 0] = warped[mask > 0]
        photo = light(rng, scene, cond)
        name = f"{a.prefix}-{i + 1:02d}.jpg"
        cv2.imwrite(os.path.join(a.out, name), cv2.cvtColor(photo, cv2.COLOR_RGB2BGR), [cv2.IMWRITE_JPEG_QUALITY, 85])
        labels.append({
            "file": name, "source": "synthetic", "width": W, "height": H,
            "corners": [[round(float(x), 1), round(float(y), 1)] for x, y in q],
            "text": text, "conditions": cond + [f"font-{font}"] + [f"ink-{c}" for c in used],
        })
        print(name, cond)
    with open(os.path.join(a.out, "labels.synthetic.json"), "w") as fh:
        json.dump(labels, fh, indent=1)


if __name__ == "__main__":
    main()
