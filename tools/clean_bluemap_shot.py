"""Clean a BlueMap screenshot for the island page backgrounds.
Usage: python3 tools/clean_bluemap_shot.py input.jpg output.jpg
Trims the right edge (cursor), and fills the black unrendered band under the sky with blended sea/haze."""
import sys, cv2, numpy as np
src, dst = sys.argv[1], sys.argv[2]
im = cv2.imread(src); im = im[:, :im.shape[1] - 24]; h, w = im.shape[:2]
sky = np.array([255, 171, 125]); skyish = (np.abs(im.astype(int) - sky).sum(axis=2) < 70)
dark = im.max(axis=2) < 28
m = np.zeros((h, w), np.uint8)
for x in range(w):
    y = 0
    while y < h * 0.5 and skyish[y, x]: y += 1
    if y >= h * 0.5: continue
    s = next((k for k in range(y, min(h, y + 8)) if dark[k, x]), None)
    if s is None: continue
    m[y:s, x] = 1; e = s; gap = 0
    while e < h * 0.6 and gap < 3:
        gap = 0 if dark[e, x] else gap + 1
        m[e, x] = 1; e += 1
m = cv2.dilate(m, np.ones((3, 3), np.uint8))
out = cv2.inpaint(im, m, 7, cv2.INPAINT_TELEA) if m.any() else im.copy()
if m.any():
    band = cv2.GaussianBlur(out, (0, 0), 5); mb = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 4)[..., None]
    out = (out * (1 - mb) + band * mb).astype(np.uint8)
cv2.imwrite(dst, out, [cv2.IMWRITE_JPEG_QUALITY, 84])
