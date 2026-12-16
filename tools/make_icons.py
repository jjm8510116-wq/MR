#!/usr/bin/env python3
"""미래생활 노동조합 PWA 아이콘 생성 (두루마리 휴지 + 파란 톤)."""
from PIL import Image, ImageDraw, ImageFilter
import os

S = 4  # supersample
N = 512 * S

def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))

def gradient(size, top, bottom):
    img = Image.new("RGB", (1, size))
    d = ImageDraw.Draw(img)
    for y in range(size):
        d.point((0, y), lerp(top, bottom, y / max(1, size - 1)))
    return img.resize((size, size))

def rounded_mask(size, radius, box=None):
    m = Image.new("L", (size, size), 0)
    d = ImageDraw.Draw(m)
    x0, y0, x1, y1 = box if box else (0, 0, size - 1, size - 1)
    d.rounded_rectangle([x0, y0, x1, y1], radius=radius, fill=255)
    return m

def build():
    base = Image.new("RGBA", (N, N), (0, 0, 0, 0))
    bg = gradient(N, (28, 116, 214), (7, 45, 95)).convert("RGBA")

    # soft highlight in the upper-left
    hi = Image.new("L", (N, N), 0)
    dh = ImageDraw.Draw(hi)
    dh.ellipse([-N * 0.35, -N * 0.55, N * 0.85, N * 0.55], fill=90)
    hi = hi.filter(ImageFilter.GaussianBlur(N * 0.10))
    bg = Image.composite(Image.new("RGBA", (N, N), (255, 255, 255, 255)), bg, hi.point(lambda v: v // 2))

    mask = rounded_mask(N, int(N * 0.225))
    base.paste(bg, (0, 0), mask)

    def sh(v):  # 512-space -> canvas
        return int(v * S)

    d = ImageDraw.Draw(base)

    # ---------- tissue roll (두루마리) ----------
    # paper sheet flapping to the right (drawn first, behind roll edge)
    sheet = [
        (sh(296), sh(168)),
        (sh(352), sh(152)),
        (sh(410), sh(176)),
        (sh(430), sh(232)),
        (sh(432), sh(300)),
        (sh(420), sh(356)),
        (sh(392), sh(392)),
        (sh(352), sh(402)),
        (sh(318), sh(384)),
        (sh(304), sh(340)),
    ]
    d.polygon(sheet, fill=(226, 238, 252, 255))
    # fold lines on the sheet
    d.line([(sh(360), sh(166)), (sh(372), sh(300)), (sh(374), sh(386))], fill=(190, 212, 238, 255), width=sh(3))
    d.line([(sh(398), sh(180)), (sh(404), sh(300)), (sh(398), sh(384))], fill=(190, 212, 238, 255), width=sh(3))

    body_l, body_r = sh(120), sh(300)
    top_y, bot_y = sh(150), sh(410)
    # cylinder body
    d.rectangle([body_l, top_y, body_r, bot_y], fill=(255, 255, 255, 255))
    # cylindrical shading on the right of the body
    for i in range(sh(46)):
        a = int(30 * (1 - i / sh(46)))
        d.line([(body_r - i, top_y), (body_r - i, bot_y)], fill=(176, 198, 226, max(0, a)))
    # bottom ellipse
    d.ellipse([body_l, bot_y - sh(34), body_r, bot_y + sh(34)], fill=(236, 243, 251, 255))
    d.rectangle([body_l, bot_y - sh(34), body_r, bot_y], fill=(255, 255, 255, 255))
    d.ellipse([body_l, bot_y - sh(34), body_r, bot_y + sh(34)], fill=None, outline=(206, 222, 241, 255), width=sh(3))
    # top ellipse
    d.ellipse([body_l, top_y - sh(34), body_r, top_y + sh(34)], fill=(255, 255, 255, 255))
    d.ellipse([body_l, top_y - sh(34), body_r, top_y + sh(34)], outline=(214, 228, 245, 255), width=sh(3))
    # core hole
    d.ellipse([sh(176), top_y - sh(17), sh(244), top_y + sh(17)], fill=(11, 62, 133, 255))
    d.ellipse([sh(186), top_y - sh(11), sh(234), top_y + sh(11)], fill=(20, 96, 184, 255))

    # ring outline for definition
    ImageDraw.Draw(base).rounded_rectangle(
        [sh(6), sh(6), sh(506), sh(506)], radius=int(sh(512) * 0.225), outline=(255, 255, 255, 46), width=sh(5)
    )
    return base


def save(img, path, size):
    img.resize((size, size), Image.LANCZOS).save(path, "PNG", optimize=True)
    print("wrote", path, os.path.getsize(path), "bytes")


if __name__ == "__main__":
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
    icon = build()
    icon.save(os.path.join(out, "icon-512.png"))
    save(icon, os.path.join(out, "icon-512.png"), 512)
    save(icon, os.path.join(out, "icon-192.png"), 192)
    save(icon, os.path.join(out, "apple-touch-icon.png"), 180)
    save(icon, os.path.join(out, "favicon-32.png"), 32)
    print("done")
