# The studio wall goes on past the edges of the photo. These strips are the photo's own edges, smoothed,
# so the page can carry the same wall and floor on without a seam.   python3 scripts/room.py
from PIL import Image
import numpy as np, os
os.makedirs("public/room", exist_ok=True)
HORIZON = {"standing": 0.7315, "seated": 0.6535}
def smooth(v, r):  # a wide running average that does not reach past the ends
    n = len(v); return np.stack([np.average(v[max(0, i - r):i + r + 1], axis=0, weights=np.hanning(2 * r + 3)[1:-1][max(0, r - i):2 * r + 1 - max(0, i + r + 1 - n)]) for i in range(n)])
rng = np.random.default_rng(1)
for pose, hz in HORIZON.items():
    a = np.asarray(Image.open(f"public/people/ada-{pose}.jpg").convert("RGB")).astype(float); h, w, _ = a.shape; k = int(h * hz)
    for side, cols in (("left", a[:, 2:22]), ("right", a[:, w - 22:w - 2])):
        v = np.median(cols, axis=1); v = np.concatenate([smooth(v[:k - 8], 90), smooth(v[k - 8:k + 14], 2), smooth(v[k + 14:], 60)])
        img = v[:, None, :] + rng.normal(0, 0.7, (h, 64, 1))  # a little grain, so the slow change of light does not show as bands
        Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).resize((64, 1200), Image.LANCZOS).save(f"public/room/{side}-{pose}.jpg", quality=88)
    t = smooth(np.median(a[2:22], axis=0), 90); img = t[None, :, :] + rng.normal(0, 0.7, (48, w, 1))
    Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save(f"public/room/top-{pose}.jpg", quality=88)
