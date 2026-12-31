#!/usr/bin/env python3
"""卡包封面縮圖：static/covers/*.png → 同名 .webp（寬 400、q68）。上新卡包放好 PNG 之後跑一次；網站只讀 .webp（src/lib/cards/cover-url.ts）。
用法：python3 scripts/gen-covers.py（需要 Pillow）"""
import os
from PIL import Image
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'static', 'covers')
for f in sorted(os.listdir(D)):
    if not f.endswith('.png'):
        continue
    im = Image.open(os.path.join(D, f))
    im = im.convert('RGBA' if im.mode in ('P', 'LA', 'RGBA') else 'RGB')
    w = min(400, im.width)
    im.resize((w, round(im.height * w / im.width)), Image.LANCZOS).save(os.path.join(D, f[:-4] + '.webp'), quality=68, method=6)
    print(f)
