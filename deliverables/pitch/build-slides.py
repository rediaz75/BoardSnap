"""Build slides.pptx (10 slides, 16:9) from demo/screenshots/*.png and qr-boardsnap.png.
Run: python3 -I build-slides.py   then   soffice --headless --convert-to pdf slides.pptx
Every number on a slide comes from eval/results.json (run 2026-12-12), the owner (Jonathan: 20 min/class,
4 classes/week) or the dated BLS / NCES pages cited on the slide. Assumptions and proposals are labelled."""
import pathlib, tempfile
import cv2
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR

HERE = pathlib.Path(__file__).resolve().parent
SHOTS = HERE / 'demo' / 'screenshots'
TMP = pathlib.Path(tempfile.mkdtemp())
INK, MUTED, BLUE, ORANGE, BG, CARD = (RGBColor(0x1d, 0x1d, 0x1f), RGBColor(0x4a, 0x4a, 0x50), RGBColor(0x0a, 0x5b, 0xd3),
                                      RGBColor(0xa8, 0x44, 0x00), RGBColor(0xf4, 0xf6, 0xfb), RGBColor(0xff, 0xff, 0xff))
FONT = 'Inter'

# Crops of the real app screenshots (2x device pixels): name -> (file, x0, x1, y0, y1)
CROPS = {'b11-orig': ('06-board11-original.png', 594, 1968, 326, 1100), 'b11-scan': ('07-board11-scanned.png', 594, 1968, 326, 1276),
         'a-orig': ('02-sampleA-original-corners.png', 594, 1968, 480, 1440), 'a-scan': ('03-sampleA-scanned.png', 594, 1968, 480, 1412),
         'a-text': ('04-sampleA-text-layer.png', 580, 1990, 150, 1000)}
IMG = {}
for k, (f, x0, x1, y0, y1) in CROPS.items():
    im = cv2.imread(str(SHOTS / f)); out = TMP / f'{k}.png'; cv2.imwrite(str(out), im[y0:y1, x0:x1]); IMG[k] = out

prs = Presentation(); prs.slide_width, prs.slide_height = Inches(13.333), Inches(7.5)
BLANK = prs.slide_layouts[6]


def text(slide, x, y, w, h, paras, anchor=MSO_ANCHOR.TOP, align=PP_ALIGN.LEFT, gap=6):
    """paras: list of (text, size, bold, colour) or lists of such runs for one paragraph."""
    tb = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h)); tf = tb.text_frame
    tf.word_wrap = True; tf.vertical_anchor = anchor
    for m in ('margin_left', 'margin_right', 'margin_top', 'margin_bottom'): setattr(tf, m, 0)
    for i, para in enumerate(paras):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph(); p.alignment = align; p.space_after = Pt(gap)
        for t, size, bold, col in (para if isinstance(para, list) else [para]):
            r = p.add_run(); r.text = t; r.font.size = Pt(size); r.font.bold = bold; r.font.color.rgb = col; r.font.name = FONT
    return tb


def card(slide, x, y, w, h, fill=CARD, line=RGBColor(0xd0, 0xd5, 0xe0)):
    s = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(x), Inches(y), Inches(w), Inches(h))
    s.adjustments[0] = 0.08; s.fill.solid(); s.fill.fore_color.rgb = fill; s.line.color.rgb = line; s.shadow.inherit = False
    return s


def pic(slide, path, x, y, w, h):
    """Fit an image inside the box, keeping its aspect ratio, centred."""
    ih, iw = cv2.imread(str(path)).shape[:2]
    scale = min(w / iw, h / ih); pw, ph = iw * scale, ih * scale
    p = slide.shapes.add_picture(str(path), Inches(x + (w - pw) / 2), Inches(y + (h - ph) / 2), Inches(pw), Inches(ph))
    p.line.color.rgb = RGBColor(0xc8, 0xcd, 0xd8); return p


def new(n, title, size=40):
    s = prs.slides.add_slide(BLANK)
    s.background.fill.solid(); s.background.fill.fore_color.rgb = BG
    if title: text(s, 0.6, 0.4, 12.1, 1.0, [(title, size, True, INK)])
    text(s, 12.2, 7.0, 0.9, 0.3, [(f'{n} / 10', 12, False, MUTED)], align=PP_ALIGN.RIGHT)
    return s


def foot(s, t): text(s, 0.6, 6.75, 11.4, 0.6, [(t, 13, False, MUTED)], anchor=MSO_ANCHOR.BOTTOM)


# 1 What I'm selling (11 words)
s = new(1, None)
text(s, 0.7, 1.3, 6.6, 3.2, [('Turn any whiteboard photo into clean, searchable class notes in seconds.', 44, True, INK)], anchor=MSO_ANCHOR.MIDDLE)
text(s, 0.7, 4.8, 6.6, 1.6, [('BoardSnap', 30, True, BLUE), ('Ramon Diaz · CAI 2840 Computer Vision, Miami Dade College', 20, False, MUTED),
                            ('boardsnap.netlify.app', 24, True, INK)])
pic(s, IMG['a-scan'], 7.7, 1.2, 5.0, 4.6)
text(s, 7.7, 5.9, 5.0, 0.4, [('Scanned in the app (synthetic sample A, computer-drawn)', 13, False, MUTED)], align=PP_ALIGN.CENTER)

# 2 The opening
s = new(2, 'The end-of-class photo you can’t use')
pic(s, IMG['b11-orig'], 0.6, 1.6, 6.6, 4.3)
text(s, 0.6, 6.0, 6.6, 0.5, [('My own phone photo (test image board-11): angled, glare, not searchable', 14, False, MUTED)])
text(s, 7.7, 1.8, 5.0, 4.2, [('~20 min', 80, True, BLUE), ('re-typing the board after every class', 30, True, INK),
                            ('Jonathan, a student (his own figure)', 20, False, MUTED)], anchor=MSO_ANCHOR.MIDDLE)

# 3 App or business? Business Model Canvas, three blocks + cost
s = new(3, 'App or business? Three canvas blocks')
blocks = [('Customer segments', ['Students who photograph boards, like Jonathan', 'Instructors who write on them']),
          ('Value proposition', ['Board photo → editable notes', 'Private: on the phone they already own']),
          ('Channels', ['Instructors share one link in class', 'Campus offices that need accessible notes'])]
for i, (h, lines) in enumerate(blocks):
    x = 0.6 + i * 4.1; card(s, x, 1.6, 3.9, 3.7)
    text(s, x + 0.3, 1.85, 3.3, 3.3, [(h, 26, True, BLUE)] + [('• ' + l, 22, False, INK) for l in lines])
card(s, 0.6, 5.55, 12.1, 1.0, fill=RGBColor(0xe8, 0xf0, 0xfd), line=BLUE)
text(s, 0.9, 5.55, 11.5, 1.0, [[('Cost structure: ', 22, True, INK), ('~$0 server cost per user. All processing runs on the user’s device; the site is static files on Netlify.', 22, False, INK)]], anchor=MSO_ANCHOR.MIDDLE)

# 4 The pain, counted
s = new(4, 'Jonathan’s cost, counted')
text(s, 0.6, 1.6, 12.1, 1.2, [[('20 min', 50, True, BLUE), (' × 4 classes = ', 50, False, INK), ('80 min / week', 50, True, INK)]])
text(s, 0.6, 3.1, 12.1, 1.4, [[('80 min × 15 weeks', 36, False, INK), (' (assumed)', 36, True, ORANGE), (' = 1,200 min = ', 36, False, INK), ('20 hours / semester', 36, True, INK)]])
text(s, 0.6, 4.9, 12.1, 1.0, [('Copying words that were already written once, into notes he still can’t search.', 26, False, INK)])
foot(s, '20 min per class and 4 classes per week: Jonathan’s figures, supplied by the owner. 15-week semester: our assumption, not his.')

# 5 Life after
s = new(5, 'Life after: check the text, don’t type it')
pic(s, IMG['b11-orig'], 0.6, 1.5, 3.5, 2.6); pic(s, IMG['b11-scan'], 4.3, 1.5, 3.0, 2.6)
text(s, 0.6, 4.2, 6.7, 1.1, [('Own photo board-11, original → scanned. The corners overshoot on the right, yet OCR word accuracy went 0 % → 62.5 % (floored at 0).', 14, False, MUTED)])
text(s, 7.7, 1.5, 5.0, 4.8, [('~0.34 s', 72, True, BLUE),
                            ('computer time per board (sum of median times: detect, warp, clean, OCR)', 20, False, INK),
                            ('80 min / week of typing → a quick check', 26, True, INK),
                            ('Own photos: OCR word accuracy 11.8 % → 37.8 % after BoardSnap', 22, False, INK)])
foot(s, 'eval/results.json, run 2026-12-12 in headless Chromium on a Linux test container (not a phone). Mixed set of 22: 5 own photos, 15 web images, 2 synthetic. Checking time not yet measured.')

# 6 Live demo
s = new(6, 'Live demo · boardsnap.netlify.app')
for i, (k, cap) in enumerate([('a-orig', '1  Corners found\n(Canny edges + contours)'), ('a-scan', '2  Perspective transform\n+ adaptive threshold'),
                              ('a-text', '3  Read text (Tesseract)\n→ download Word (.docx)')]):
    x = 0.6 + i * 4.1; pic(s, IMG[k], x, 1.45, 3.9, 3.2)
    text(s, x, 4.75, 3.9, 0.9, [(cap.split('\n')[0], 22, True, INK), (cap.split('\n')[1], 18, False, MUTED)], align=PP_ALIGN.CENTER)
text(s, 0.6, 5.8, 12.1, 0.5, [[('Test set: ', 20, True, INK), ('OCR word accuracy 23.3 % → 35.4 % after BoardSnap (own photos 11.8 % → 37.8 %)', 20, False, INK)]])
foot(s, 'Mixed set of 22 images: 5 own, 15 web, 2 synthetic (eval/results.json, 2026-12-12). Sample A is synthetic (computer-drawn). Backup: demo/backup-demo.webm, an automated recording of the real app.')

# 7 Market size
s = new(7, 'How big is the problem?')
rows = [[('1 student: ', 28, False, INK), ('80 min / week', 28, True, BLUE), ('   (Jonathan)', 20, False, MUTED)],
        [('15.4 M', 28, True, INK), (' US undergraduates, fall 2021', 28, False, INK), ('   (NCES)', 20, False, MUTED)],
        [('× 1 %', 28, True, INK), (' lose what Jonathan loses', 28, False, INK), ('   ASSUMPTION', 20, True, ORANGE)],
        [('= 154,000 students × 80 min = 12,320,000 min', 28, False, INK)], [('≈ ', 28, False, INK), ('205,000 hours of re-typing / week', 28, True, BLUE)],
        [('Channel: ', 28, False, INK), ('1,378,200', 28, True, INK), (' US postsecondary teachers, 2025', 28, False, INK), ('   (BLS)', 20, False, MUTED)]]
text(s, 0.6, 1.5, 12.1, 5.0, rows, gap=14)
foot(s, 'NCES Fast Facts “Enrollment” (fall 2021 data), nces.ed.gov/fastfacts/display.asp?id=98 · BLS Occupational Outlook Handbook, “Postsecondary Teachers”, page dated 2026-08-27, bls.gov/ooh · The 1 % is an assumption, not data.')

# 8 Money (proposal)
s = new(8, 'How it would make money')
text(s, 0.6, 1.25, 12.1, 0.5, [('PROPOSED: a plan to test, not data', 22, True, ORANGE)])
for i, (h, big, sub) in enumerate([('Students', 'Free', 'Scanning, text and every export'),
                                   ('Campus licence (proposed)', '$1', 'per student per year, for offices that need same-day notes'),
                                   ('Cost per user', '~$0', 'server cost: static site, processing on the user’s device')]):
    x = 0.6 + i * 4.1; card(s, x, 2.0, 3.9, 4.0)
    text(s, x + 0.3, 2.25, 3.3, 3.6, [(h, 24, True, INK), (big, 72, True, BLUE), (sub, 20, False, INK)])
foot(s, 'No price has been tested with a buyer. The ~$0 is true today: the site is static files on Netlify and all image work runs in the browser.')

# 9 Competition
s = new(9, 'Why anyone would switch')
card(s, 0.6, 1.5, 5.6, 4.9)
text(s, 0.9, 1.7, 5.1, 4.6, [('The real competition', 26, True, INK), ('• Doing nothing, or re-typing by hand', 24, True, BLUE),
                            ('• Microsoft Lens', 22, False, INK), ('• Google Lens', 22, False, INK), ('• Adobe Scan', 22, False, INK),
                            ('• Phone notes apps', 22, False, INK), ('Named only: no claims about their features.', 16, False, MUTED)])
card(s, 6.6, 1.5, 6.1, 4.9, fill=RGBColor(0xe8, 0xf0, 0xfd), line=BLUE)
text(s, 6.9, 1.7, 5.6, 4.6, [('What BoardSnap does', 26, True, INK), ('• On the device: no image leaves it', 22, False, INK),
                            ('• Offline after the first visit', 22, False, INK), ('• Free', 22, False, INK),
                            ('• SVG + Word (.docx) + searchable PDF', 22, False, INK), ('• Open code on GitHub', 22, False, INK)])

# 10 The ask
s = new(10, None)
text(s, 0.7, 1.0, 7.3, 3.6, [('Scan this.', 54, True, BLUE), ('Photograph a whiteboard this week.', 34, True, INK),
                            ('Tell me what broke.', 34, True, INK)], anchor=MSO_ANCHOR.MIDDLE)
text(s, 0.7, 4.9, 7.3, 1.6, [('boardsnap.netlify.app', 32, True, INK), ('github.com/rediaz75/BoardSnap', 20, False, MUTED),
                            ('Ramon Diaz · thank you', 20, False, MUTED)])
pic(s, HERE / 'qr-boardsnap.png', 8.4, 1.0, 4.4, 4.4)
text(s, 8.4, 5.5, 4.4, 0.4, [('https://boardsnap.netlify.app', 16, False, MUTED)], align=PP_ALIGN.CENTER)

prs.save(HERE / 'slides.pptx'); print('wrote', HERE / 'slides.pptx', len(prs.slides), 'slides')
