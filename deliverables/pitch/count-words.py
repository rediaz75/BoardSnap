"""Count spoken words per slide in script.md (lines starting with '> ') and time them at 140 wpm.
Usage: python3 count-words.py            (prints the table)
       python3 count-words.py --write    (also fills the TIMING_TABLE / table rows in script.md)
The 'If the demo fails' fallback line is excluded (it replaces, not adds to, the demo)."""
import re, sys, pathlib
WPM, DEMO_SLOT, DEMO_CLICKS_S = 140, 120, 25
p = pathlib.Path(__file__).with_name('script.md'); src = p.read_text()
body = src.split('\n## Timing')[0]
slides = re.findall(r'^## Slide (\d+) · (.+?) \((\d+):(\d+)\)\n(.*?)(?=^## |\Z)', body, re.S | re.M)
fmt = lambda s: f"{int(s)//60}:{int(round(s))%60:02d}"
rows, total, total_words = [], 0, 0
for n, title, m, s, text in slides:
    text = text.split('**If the demo fails**')[0]
    spoken = ' '.join(l[2:] for l in text.splitlines() if l.startswith('> '))
    w = len(re.findall(r"[A-Za-z0-9][\w'.-]*", spoken)); total_words += w
    secs = w / WPM * 60; slot = int(m) * 60 + int(s)
    used = max(secs + DEMO_CLICKS_S, DEMO_SLOT) if n == '6' else secs
    total += used
    note = f" + ~{DEMO_CLICKS_S} s clicks/waits → {fmt(used)}" if n == '6' else ''
    rows.append(f"| {n} | {title} | {w} | {fmt(secs)}{note} | {m}:{s} |")
rows.append(f"| | **Total** | **{total_words}** | **{fmt(total)}** | 7:10 |")
table = '\n'.join(rows); print(table)
print(f"TOTAL {fmt(total)} ({'inside' if 390 <= total <= 450 else 'OUTSIDE'} 6:30-7:30)")
if '--write' in sys.argv:
    p.write_text(re.sub(r'(\| # \| Slide .*?\n\|---.*?\n)(?:TIMING_TABLE|(?:\|.*\n?)+)', lambda mm: mm.group(1) + table + '\n', src, count=1, flags=re.S))
