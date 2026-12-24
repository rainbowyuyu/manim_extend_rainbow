"""Build the fictional relief and its matching transect. No geographic input."""
import json
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

out = Path(__file__).resolve().parent / "assets"
rng = np.random.default_rng(5808)
w, h = 2304, 480
y, x = np.mgrid[:h, :w]


def noise(period):
    grid = rng.normal(size=(h // period + 6, w // period + 6))
    return map_coordinates(grid, [y / period + 2, x / period + 2], order=3)


spine = 222 + 81 * np.sin(x / 225) - 38 * np.sin(x / 97)
fold = (y - spine + noise(93) * 27) / 130
summits = 0.77 + 0.20 * np.cos(x / 135) + 0.14 * np.sin(x / 62)
z = 1030 + 1370 * np.exp(-fold**2 * 0.72) * summits
z += 118 * noise(111) + 58 * noise(59) + 23 * noise(28) + 12 * noise(13) + 4 * noise(6)
z = gaussian_filter(z, 1.2)
dy, dx = np.gradient(z)
illum = np.clip((dx * 0.70 + dy * 0.72) / 17, -1, 1)
levels = np.array([650, 1250, 1780, 2200, 2600, 3050])
inks = np.array([[120,150,137],[153,175,150],[186,193,154],[213,201,162],[232,220,186],[245,236,211]])
rgb = np.stack([np.interp(z, levels, inks[:, i]) for i in range(3)], axis=-1)
rgb += illum[..., None] * np.array([29, 30, 27])
grade = np.maximum(np.hypot(dx, dy), 0.02)
for interval, weight, width in [(40, 0.42, 0.53), (200, 0.54, 0.85)]:
    d = np.abs((z + interval / 2) % interval - interval / 2) / grade
    a = np.exp(-((d / width) ** 2)) * weight
    rgb = rgb * (1 - a[..., None]) + np.array([71, 87, 69]) * a[..., None]
rgb += rng.normal(0, 1.25, (h, w, 1))
Image.fromarray(np.uint8(np.clip(rgb, 0, 255))).save(out / "relief.webp", lossless=True, method=4)

xs = np.arange(w)
ys = np.rint(253 + 59 * np.sin(xs / 172) - 23 * np.sin(xs / 83)).astype(int)
profile = {"y": ys.tolist(), "height": np.rint(z[ys, xs]).astype(int).tolist()}
(out / "transect.js").write_text("window.TRANSECT=" + json.dumps(profile, separators=(",", ":")) + ";\n", encoding="utf-8")
