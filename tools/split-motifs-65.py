#!/usr/bin/env python3
"""Cuts the five motifs out of the full-size 65-years logo (tools/logo-65-original.webp)
so the pillar emblems, tap blooms and pulse use the logo's own shapes, not copies:
dots, bars, triangles, arcs and the compass star. Writes assets/motif-*.webp.

    python3 tools/split-motifs-65.py
"""
from PIL import Image
import math, os

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
im = Image.open(os.path.join(root, 'tools', 'logo-65-original.webp')).convert('RGBA')
W, H = im.size
k = W / 1932.0                       # boxes below were measured on a 1932 px view of the logo
px = im.load()

def orange(r, g, b): return r > b + 40
def blue(r, g, b): return b > r + 40

# name: (left, top, right, bottom) in the 1932 px view, colour test, optional circle (cx, cy, radius)
MOTIFS = {
    'dots':  ((860, 490, 1122, 757), orange, None),
    'bars':  ((1138, 490, 1525, 757), orange, None),
    'tri':   ((860, 775, 1122, 1037), orange, None),
    'arcs':  ((968, 1297, 1582, 1700), orange, None),
    'star':  ((520, 1065, 968, 1515), blue, (743, 1290, 214)),
}

for name, (box, test, circ) in MOTIFS.items():
    l, t, r, b = [int(round(v * k)) for v in box]
    out = Image.new('RGBA', (r - l, b - t), (0, 0, 0, 0))
    op = out.load()
    for y in range(t, b):
        for x in range(l, r):
            R, G, B, A = px[x, y]
            if A < 20 or not test(R, G, B): continue
            if circ and math.hypot(x - circ[0] * k, y - circ[1] * k) > circ[2] * k: continue
            op[x - l, y - t] = (R, G, B, A)
    bb = out.getbbox()
    out = out.crop(bb)
    side = int(max(out.size) * 1.12)
    sq = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    sq.paste(out, ((side - out.width) // 2, (side - out.height) // 2))
    sq.save(os.path.join(root, 'assets', f'motif-{name}.webp'), quality=94, method=6)
    print(name, out.size, '->', sq.size)
