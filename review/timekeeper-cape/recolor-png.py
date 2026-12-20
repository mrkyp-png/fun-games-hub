"""사용자(V2242 C): 타임 키퍼 망토 붉은색 — 상점·보관함 그림(앞모습, 등판 그림은 안 보임)의 보라 천만 붉게
실행: python -X utf8 review/timekeeper-cape/recolor-png.py"""
from pathlib import Path
import numpy as np
from PIL import Image

SHOP = Path(__file__).resolve().parents[2] / "mole/assets/costume-preview"
for src, dst in (("hold-time-outfit.png", "hold-time-v2242-outfit.png"), ("hold-time-worn.png", "hold-time-v2242-worn.png")):
    im = Image.open(SHOP / src).convert("RGBA")
    a = np.asarray(im).copy()
    hsv = np.asarray(im.convert("RGB").convert("HSV")).astype(float)
    h = hsv[..., 0] * 360 / 255
    m = (h > 235) & (h < 320) & (hsv[..., 1] > 25) & (a[..., 3] > 0)   # 보라 천(하늘색 테두리·금색·살색 제외)
    hsv[..., 0] = np.where(m, 356 * 255 / 360, hsv[..., 0])
    hsv[..., 1] = np.where(m, np.clip(hsv[..., 1] * 2.4 + 60, 0, 235), hsv[..., 1])
    hsv[..., 2] = np.where(m, np.clip(hsv[..., 2] * 1.12, 0, 255), hsv[..., 2])
    rgb = np.asarray(Image.fromarray(hsv.astype(np.uint8), "HSV").convert("RGB"))
    a[..., :3] = np.where(m[..., None], rgb, a[..., :3])
    Image.fromarray(a).save(SHOP / dst)
    print("WROTE", dst, int(m.sum()))
