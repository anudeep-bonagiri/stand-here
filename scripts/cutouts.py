# Cuts each garment out of its museum photo, for the rail on the page and for the score. Needs opencv and Pillow.
#   python3 scripts/cutouts.py
import cv2, numpy as np, os
from PIL import Image
os.makedirs("public/rail", exist_ok=True); os.makedirs("data/cutouts", exist_ok=True)
for f in sorted(os.listdir("data/garments")):
    im = cv2.imread("data/garments/" + f); s = 900 / max(im.shape[:2]); im = cv2.resize(im, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
    h, w = im.shape[:2]; lab = cv2.cvtColor(im, cv2.COLOR_BGR2LAB).astype(np.float32)
    # The backdrop is plain: fit its slow change of light from the edges, then keep what differs from it.
    e = max(6, int(0.02 * min(h, w))); edge = np.zeros((h, w), bool); edge[:e] = edge[-e:] = True; edge[:, :e] = edge[:, -e:] = True
    y, x = np.mgrid[0:h, 0:w] / max(h, w); A = np.stack([np.ones_like(x), x, y, x * y, x * x, y * y], -1)
    back = np.stack([A @ np.linalg.lstsq(A[edge], lab[..., k][edge], rcond=None)[0] for k in range(3)], -1); diff = lab - back
    hue = np.linalg.norm(diff[..., 1:], axis=2); drop = -diff[..., 0]
    shadow = (hue < 5) & (drop > -12) & (drop < 75)  # a shadow is darker than the backdrop but keeps its colour
    shadow = cv2.morphologyEx(shadow.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)) > 0
    m = np.where(shadow, cv2.GC_BGD, np.where((hue > 14) | (drop > 95), cv2.GC_FGD, cv2.GC_PR_FGD)).astype(np.uint8); m[edge] = cv2.GC_BGD
    cv2.grabCut(im, m, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK)
    fg = ((m == 1) | (m == 3)).astype(np.uint8); fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); fg = cv2.morphologyEx(fg, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
    n, lb, st, _ = cv2.connectedComponentsWithStats(fg); fg = (lb == 1 + np.argmax(st[1:, 4])).astype(np.uint8)
    inv, lb, st, _ = cv2.connectedComponentsWithStats(1 - fg)  # fill holes that do not touch the edge
    for i in range(1, inv):
        if st[i, 4] < 0.01 * h * w and st[i, 0] > 0 and st[i, 1] > 0: fg[lb == i] = 1
    a = cv2.GaussianBlur(cv2.erode(fg, np.ones((3, 3), np.uint8)).astype(np.float32), (0, 0), 0.8)
    ys, xs = np.where(a > 0.02); box = (slice(ys.min(), ys.max() + 1), slice(xs.min(), xs.max() + 1))
    out = np.dstack([cv2.cvtColor(im, cv2.COLOR_BGR2RGB), (a * 255).astype(np.uint8)])[box]
    cut = Image.fromarray(out, "RGBA"); cut.save("data/cutouts/" + f.replace(".jpg", ".webp"), quality=86, method=6)  # full size, for the score
    cut.thumbnail((440, 440)); cut.save("public/rail/" + f.replace(".jpg", ".webp"), quality=82, method=6)  # small, for the page; print(f, out.shape[:2], f"{fg.mean():.2f} of the photo")
