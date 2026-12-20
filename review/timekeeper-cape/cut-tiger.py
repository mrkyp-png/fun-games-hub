"""사용자(V2242 C): 타임 키퍼 망토 등판 = 호랑이+금색 시계판 — 이미지젠 시안에서 금색 테두리 원을 맞춰 원형으로 잘라 냄
실행: python -X utf8 review/timekeeper-cape/cut-tiger.py <시안.png>"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image

src = Image.open(sys.argv[1]).convert("RGB")
a = np.asarray(src).astype(float)
r, g, b = a[..., 0], a[..., 1], a[..., 2]
h, w = r.shape
yy, xx = np.mgrid[0:h, 0:w]
# 금색 테두리 후보: 노란 금색, 그림 가운데 원 둘레 근처(망토 가장자리 금색 줄 제외)
gold = (r > 170) & (g > 120) & (b < 90) & (r - b > 110)
cx0, cy0 = w * .5, h * .5
d0 = np.hypot(xx - cx0, yy - cy0)
cand = gold & (d0 > 250) & (d0 < 420)
X, Y = xx[cand].astype(float), yy[cand].astype(float)
# 최소제곱 원 맞춤
A = np.c_[2 * X, 2 * Y, np.ones_like(X)]
sol, *_ = np.linalg.lstsq(A, X ** 2 + Y ** 2, rcond=None)
cx, cy = sol[0], sol[1]
rad = np.sqrt(sol[2] + cx ** 2 + cy ** 2)
d = np.hypot(X - cx, Y - cy)
keep = np.abs(d - rad) < 25           # 바깥 튀는 점 버리고 다시
A = np.c_[2 * X[keep], 2 * Y[keep], np.ones(keep.sum())]
sol, *_ = np.linalg.lstsq(A, X[keep] ** 2 + Y[keep] ** 2, rcond=None)
cx, cy = sol[0], sol[1]
rad = np.sqrt(sol[2] + cx ** 2 + cy ** 2)
outer = rad + 10                       # 금색 테두리 바깥까지
print("circle", round(cx), round(cy), round(rad))
box = (int(cx - outer), int(cy - outer), int(cx + outer), int(cy + outer))
crop = src.crop(box).resize((512, 512), Image.LANCZOS).convert("RGBA")
m = np.hypot(*np.mgrid[0:512, 0:512][::-1] - 255.5) <= 255.5 * (rad + 8) / outer
al = np.asarray(crop).copy()
al[..., 3] = np.where(m, 255, 0)
out = Path(__file__).with_name("emblem-tiger-clock.png")
Image.fromarray(al).save(out)
print("WROTE", out)
