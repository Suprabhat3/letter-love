"""Cut the Love scenes' painted art into link-preview art (public/og/).

Satori draws PNG and JPEG but not WebP, so the previews' art is prepared
here. Writes:

  public/og/ribbon/backdrop.jpg      linen in afternoon light, the ribbon-tied
                                     bundle laid on it (tilted as on the card)
  public/og/ribbon/bow.png           the bow, drawn over the address by Satori
  public/og/paper-boat/backdrop.jpg  the spring stream with the paper boat,
                                     its reflection, ripples and petals

The geometry constants below are mirrored in components/og/scenes/love.tsx;
change them together. Idempotent: run `python -I scripts/og-art-love.py`
from the repo root.
"""

import math
import random
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
W, H = 1200, 630

# Ribbon bundle: the object box (unrotated) and its tilt, as in love.tsx.
BUNDLE_W = 740
BUNDLE_CX, BUNDLE_CY = 600, 286
BUNDLE_TILT = -5  # degrees, CSS sense (negative = counter-clockwise)
BOW_W = round(BUNDLE_W * 0.43)

# Paper boat: sprite box and tilt, as in love.tsx.
BOAT_W = 860
BOAT_CX, BOAT_CY = 600, 250
BOAT_TILT = -3


def load(rel: str) -> Image.Image:
    return Image.open(PUBLIC / rel).convert("RGBA")


def cover(img: Image.Image, scale: float, fx: float, fy: float) -> Image.Image:
    """Scale to cover W×H (times `scale`), cropping at fraction fx, fy."""
    s = max(W / img.width, H / img.height) * scale
    big = img.resize((round(img.width * s), round(img.height * s)), Image.LANCZOS)
    x = round((big.width - W) * fx)
    y = round((big.height - H) * fy)
    return big.crop((x, y, x + W, y + H))


def radial(size, cx, cy, rx, ry, inner: int, outer: int) -> Image.Image:
    """An L mask: `inner` at the centre falling smoothly to `outer` at the rim."""
    w, h = size
    small = Image.new("L", (w // 4, h // 4))
    px = small.load()
    for y in range(small.height):
        for x in range(small.width):
            d = math.hypot((x * 4 - cx) / rx, (y * 4 - cy) / ry)
            t = min(1.0, d)
            t = t * t * (3 - 2 * t)
            px[x, y] = round(inner + (outer - inner) * t)
    return small.resize(size, Image.BILINEAR)


def tilted(sprite: Image.Image, width: int, tilt: float) -> Image.Image:
    h = round(sprite.height * width / sprite.width)
    return sprite.resize((width, h), Image.LANCZOS).rotate(-tilt, Image.BICUBIC, expand=True)


def paste_centered(base: Image.Image, sprite: Image.Image, cx: float, cy: float) -> None:
    base.alpha_composite(sprite, (round(cx - sprite.width / 2), round(cy - sprite.height / 2)))


def shadow_of(sprite: Image.Image, blur: int, alpha: float, color=(70, 40, 30)) -> Image.Image:
    a = sprite.getchannel("A").point(lambda v: round(v * alpha))
    pad = blur * 3
    canvas = Image.new("L", (sprite.width + pad * 2, sprite.height + pad * 2))
    canvas.paste(a, (pad, pad))
    canvas = canvas.filter(ImageFilter.GaussianBlur(blur))
    out = Image.new("RGBA", canvas.size, color + (0,))
    out.putalpha(canvas)
    return out


def save_jpeg(img: Image.Image, rel: str) -> None:
    out = PUBLIC / "og" / rel
    out.parent.mkdir(parents=True, exist_ok=True)
    img.convert("RGB").save(out, "JPEG", quality=84, optimize=True, progressive=True)
    print(f"{rel}: {out.stat().st_size // 1024} KB")


def save_png(img: Image.Image, rel: str) -> None:
    out = PUBLIC / "og" / rel
    out.parent.mkdir(parents=True, exist_ok=True)
    img.save(out, "PNG", optimize=True)
    print(f"{rel}: {img.size} {out.stat().st_size // 1024} KB")


def ribbon() -> None:
    linen = cover(load("stationery/linen.webp"), 1.0, 0.5, 0.28)
    # Late-afternoon warmth: a little richer, a glow where the bundle lies,
    # the corners sinking into shade.
    linen = ImageEnhance.Color(linen).enhance(1.08)
    glow = Image.new("RGBA", (W, H), (255, 236, 205, 255))
    linen = Image.composite(
        Image.blend(linen, glow, 0.22), linen, radial((W, H), 640, 260, 520, 330, 255, 0)
    )
    shade = Image.new("RGBA", (W, H), (88, 52, 40, 255))
    linen = Image.composite(shade, linen, radial((W, H), 600, 300, 760, 470, 0, 120))

    bundle = load("stationery/bundle.webp")
    face = tilted(bundle, BUNDLE_W, BUNDLE_TILT)
    soft = shadow_of(face, 18, 0.55)
    paste_centered(linen, soft, BUNDLE_CX + 10, BUNDLE_CY + 22)
    contact = shadow_of(face, 5, 0.35)
    paste_centered(linen, contact, BUNDLE_CX + 3, BUNDLE_CY + 5)
    paste_centered(linen, face, BUNDLE_CX, BUNDLE_CY)
    save_jpeg(linen, "ribbon/backdrop.jpg")

    # The bow: drawn by Satori after the address, so it lies over the ink as
    # on the card. Its own shadow is baked into the sprite.
    bow = load("stationery/bow.webp")
    bh = round(bow.height * BOW_W / bow.width)
    bow = bow.resize((BOW_W, bh), Image.LANCZOS)
    pad = 24
    out = Image.new("RGBA", (BOW_W + pad * 2, bh + pad * 2))
    sh = bow.getchannel("A").point(lambda v: round(v * 0.4))
    sh_img = Image.new("RGBA", bow.size, (80, 36, 36, 0))
    sh_img.putalpha(sh)
    out.alpha_composite(sh_img, (pad + 5, pad + 8))
    out = Image.merge(
        "RGBA", (*out.split()[:3], out.getchannel("A").filter(ImageFilter.GaussianBlur(6)))
    )
    out.alpha_composite(bow, (pad, pad))
    # 256 colours is plenty for one soft pink ribbon, and a third the bytes.
    save_png(out.quantize(256, Image.Quantize.FASTOCTREE, dither=Image.Dither.FLOYDSTEINBERG), "ribbon/bow.png")


def paper_boat() -> None:
    stream = cover(load("openings/stream.webp"), 1.06, 0.52, 0.5)
    stream = ImageEnhance.Color(stream).enhance(1.05)
    # Golden light falling across the water from the upper right.
    sun = Image.new("RGBA", (W, H), (255, 240, 196, 255))
    stream = Image.composite(
        Image.blend(stream, sun, 0.28), stream, radial((W, H), 880, 40, 700, 420, 255, 0)
    )
    # The lower water sinks into a deeper green so the line written on it reads.
    deep = Image.new("RGBA", (W, H), (18, 58, 52, 255))
    fade = Image.linear_gradient("L").resize((W, H))  # 0 at top → 255 at bottom
    fade = fade.point(lambda v: 0 if v < 140 else round(min(1, (v - 140) / 115) ** 1.6 * 175))
    stream = Image.composite(deep, stream, fade)
    vignette = Image.new("RGBA", (W, H), (22, 48, 40, 255))
    stream = Image.composite(vignette, stream, radial((W, H), 600, 300, 760, 460, 0, 110))

    boat = load("openings/boat.webp")
    hull = tilted(boat, BOAT_W, BOAT_TILT)
    bh = round(boat.height * BOAT_W / boat.width)

    # Reflection: the hull mirrored at the waterline, fading with depth and
    # broken into horizontal slivers by the current.
    refl = hull.transpose(Image.FLIP_TOP_BOTTOM)
    refl = refl.resize((refl.width, round(refl.height * 0.62)), Image.LANCZOS)
    wavy = Image.new("RGBA", refl.size)
    for y in range(refl.height):
        dx = round(math.sin(y * 0.55) * (2 + y * 0.06))
        wavy.paste(refl.crop((0, y, refl.width, y + 1)), (dx, y))
    depth = Image.linear_gradient("L").resize(refl.size).point(lambda v: round(max(0, 1 - v / 190) ** 1.2 * 255))
    tint = Image.new("RGBA", refl.size, (214, 226, 196, 255))
    tint = Image.blend(wavy, tint, 0.45)
    tint.putalpha(ImageChops.multiply(wavy.getchannel("A"), depth).point(lambda v: round(v * 0.55)))
    # The keel: the lowest opaque row of the tilted hull, and its middle.
    alpha = hull.getchannel("A").point(lambda v: 255 if v > 128 else 0)
    bbox = alpha.getbbox()
    keel = BOAT_CY - hull.height / 2 + bbox[3] - 1
    row = alpha.crop((0, bbox[3] - 12, hull.width, bbox[3] - 11)).getbbox()
    keel_x = BOAT_CX - hull.width / 2 + (row[0] + row[2]) / 2
    keel_w = row[2] - row[0]
    stream.alpha_composite(tint, (round(BOAT_CX - tint.width / 2), round(keel - 10)))

    # A soft shadow where it sits, and ripples spreading from the hull.
    sit = Image.new("RGBA", (W, H))
    ImageDraw.Draw(sit).ellipse(
        (BOAT_CX - 260, keel - 30, BOAT_CX + 300, keel + 18), fill=(16, 54, 48, 120)
    )
    stream.alpha_composite(sit.filter(ImageFilter.GaussianBlur(18)))
    rings = Image.new("RGBA", (W, H))
    d = ImageDraw.Draw(rings)
    for k, (rx, a) in enumerate([(380, 150), (470, 105), (575, 64)]):
        ry = rx * 0.2
        cy = keel - 34 + k * 10
        box = (BOAT_CX - rx, cy - ry, BOAT_CX + rx, cy + ry)
        d.arc(box, 8, 172, fill=(255, 252, 228, a), width=3)
        d.arc((box[0] + 6, box[1] + 5, box[2] - 6, box[3] + 5), 14, 166, fill=(40, 110, 98, a // 2), width=2)
    stream.alpha_composite(rings.filter(ImageFilter.GaussianBlur(1.2)))

    paste_centered(stream, hull, BOAT_CX, BOAT_CY)
    # Where the hull meets the water: the bottom sinks a little into green,
    # with a bright line of water pressed against it.
    sink = Image.new("RGBA", (W, H))
    ImageDraw.Draw(sink).ellipse(
        (keel_x - keel_w / 2 - 40, keel - 22, keel_x + keel_w / 2 + 40, keel + 22), fill=(70, 146, 126, 150)
    )
    hull_mask = Image.new("L", (W, H))
    hull_mask.paste(hull.getchannel("A"), (round(BOAT_CX - hull.width / 2), round(BOAT_CY - hull.height / 2)))
    sink = sink.filter(ImageFilter.GaussianBlur(10))
    sink.putalpha(ImageChops.multiply(sink.getchannel("A"), hull_mask))
    stream.alpha_composite(sink)
    shine = Image.new("RGBA", (W, H))
    ImageDraw.Draw(shine).arc(
        (keel_x - keel_w / 2 - 50, keel - 40, keel_x + keel_w / 2 + 50, keel + 3), 15, 165, fill=(255, 250, 226, 190), width=3
    )
    stream.alpha_composite(shine.filter(ImageFilter.GaussianBlur(1.6)))

    # Cherry petals floating on the current (fixed seed: same every run).
    rand = random.Random(7)
    petals = Image.new("RGBA", (W, H))
    for _ in range(40):
        x = rand.random() * W
        y = 140 + rand.random() ** 0.8 * 470
        if (abs(x - BOAT_CX) < 440 and BOAT_CY - 190 < y < BOAT_CY + 240) or (abs(x - W / 2) < 300 and y > 530):
            continue  # keep the boat clear
        s = 9 + rand.random() * 7
        p = Image.new("RGBA", (64, 64))
        col = rand.choice([(246, 192, 202), (252, 214, 214), (236, 168, 184), (250, 204, 214)])
        pd = ImageDraw.Draw(p)
        # A cherry petal: a rounded teardrop with a notch at the tip.
        pts = []
        for i in range(40):
            t = i / 40 * 2 * math.pi
            r = s * (0.62 + 0.38 * math.cos(t)) * (1 - 0.18 * math.exp(-((t - math.pi) ** 2) * 30))
            pts.append((32 + r * math.cos(t) * 1.25, 32 + r * math.sin(t) * 0.8))
        pd.polygon(pts, fill=col + (215,))
        p = p.filter(ImageFilter.GaussianBlur(0.6)).rotate(rand.random() * 360, Image.BICUBIC)
        shadow = Image.new("RGBA", (64, 64), (20, 60, 50, 0))
        shadow.putalpha(p.getchannel("A").point(lambda v: v // 4).filter(ImageFilter.GaussianBlur(2)))
        petals.alpha_composite(shadow, (round(x - 30), round(y - 29)))
        petals.alpha_composite(p, (round(x - 32), round(y - 32)))
    stream.alpha_composite(petals)
    save_jpeg(stream, "paper-boat/backdrop.jpg")


if __name__ == "__main__":
    ribbon()
    paper_boat()
