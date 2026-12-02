#!/usr/bin/env python3
"""Cuts the 65-years logo (tools/logo-65-source.webp) into the three layers that
build in on the ?v=65 landing screen: the blue shapes (the 6, the X mark, the
compass), the orange top (Ayala Foundation lettering, dots, bars) and the
orange bottom (triangles, the 5, arcs, YEARS). Stacked, they equal the logo.

    python3 tools/split-logo-65.py
"""
from PIL import Image
import os

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
im = Image.open(os.path.join(root, 'tools', 'logo-65-source.webp')).convert('RGBA')
w, h = im.size
px = im.load()

def is_blue(r, g, b): return b > r + 40
def is_orange(r, g, b): return r > b + 40

# Orange rows tell us where the dots/bars end and the triangles begin.
rows = [0] * h
for y in range(h):
    for x in range(0, w, 2):
        r, g, b, a = px[x, y]
        if a > 128 and is_orange(r, g, b): rows[y] += 1
lo, hi = int(h * 0.42), int(h * 0.62)
empty = [y for y in range(lo, hi) if rows[y] == 0]
# the middle of the longest empty run between the two orange groups
runs, cur = [], []
for y in empty:
    if cur and y != cur[-1] + 1: runs.append(cur); cur = []
    cur.append(y)
if cur: runs.append(cur)
cut = (lambda r: r[len(r) // 2])(max(runs, key=len)) if runs else int(h * 0.5)

blue = Image.new('RGBA', im.size, (0, 0, 0, 0))
top = Image.new('RGBA', im.size, (0, 0, 0, 0))
bottom = Image.new('RGBA', im.size, (0, 0, 0, 0))
bp, tp, op = blue.load(), top.load(), bottom.load()
for y in range(h):
    for x in range(w):
        r, g, b, a = px[x, y]
        if a == 0: continue
        if is_blue(r, g, b): bp[x, y] = (r, g, b, a)
        elif y < cut: tp[x, y] = (r, g, b, a)
        else: op[x, y] = (r, g, b, a)

for name, layer in (('blue', blue), ('top', top), ('bottom', bottom)):
    layer.save(os.path.join(root, 'assets', f'logo-65-{name}.webp'), quality=92, method=6)
print('cut at row', cut, 'of', h)
