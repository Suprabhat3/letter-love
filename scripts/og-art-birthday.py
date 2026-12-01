"""Cut the Birthday scenes' painted art into link-preview art (public/og/).

Satori draws PNG and JPEG but not WebP, so the previews' art is prepared
here. Writes:

  public/og/wish/backdrop.jpg         the dark kitchen, warmed around the cake
                                      as if its candles were already lit
  public/og/wish/candle-0..9.png      the number candles, lit warm from above
  public/og/wish/candle-plain.png     (the plain one, for a card with no age)
  public/og/surprise/backdrop.jpg     the lit party room, two poppers going off
                                      from the bottom corners
  public/og/surprise/flag-0..5.png    the six blank pennants
  public/og/balloons/backdrop.jpg     the golden-hour hill, a bunch of balloons
                                      tied to the post, the envelope hanging on it
  public/og/balloons/balloon-0..7.png small balloons for the sky
  public/og/dandelion/backdrop.jpg    the dusk meadow, the hand raising a half-
                                      blown clock
  public/og/dandelion/seed-0..5.png   seeds for the drift up to the name

The geometry constants below are mirrored in components/og/scenes/birthday.tsx
(look for the same names); change them together. Idempotent: run
`python -I scripts/og-art-birthday.py` from the repo root.
"""

import math
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
OPEN = PUBLIC / "openings"
OUT = PUBLIC / "og"
W, H = 1200, 630
SS = 2  # compose at 2x, then scale down


def load(rel: str) -> Image.Image:
    return Image.open(OPEN / rel).convert("RGBA")


def place(img: Image.Image, scale: float, ox: float, oy: float) -> Image.Image:
    """The plate scaled by `scale`, its point (ox, oy) (scaled px) at the canvas origin; 2x canvas."""
    s = scale * SS
    big = img.resize((round(img.width * s), round(img.height * s)), Image.LANCZOS)
    x, y = round(ox * SS), round(oy * SS)
    return big.crop((x, y, x + W * SS, y + H * SS))


def radial(cx: float, cy: float, rx: float, ry: float, peak: float = 1.0, size=(W * SS, H * SS)) -> Image.Image:
    """An L mask: `peak` at (cx, cy) (1x px) falling smoothly to 0 at the ellipse (rx, ry)."""
    g = Image.radial_gradient("L")  # 256², 0 at the centre → 255 at radius 128 and beyond
    g = g.point(lambda v: round(255 * peak * max(0.0, 1 - v / 128) ** 1.6))
    g = g.resize((round(rx * 2 * SS), round(ry * 2 * SS)), Image.BICUBIC)
    m = Image.new("L", size, 0)
    m.paste(g, (round((cx - rx) * SS), round((cy - ry) * SS)))
    return m


def tint(img: Image.Image, rgb, amount: float) -> Image.Image:
    """Multiply toward a colour (amount 0..1), keeping alpha."""
    r, g, b, a = img.split()
    out = []
    for ch, k in zip((r, g, b), rgb):
        f = 1 - amount + amount * k / 255
        out.append(ch.point(lambda v, f=f: min(255, round(v * f))))
    return Image.merge("RGBA", (*out, a))


def glow(base: Image.Image, cx, cy, rx, ry, rgb, peak) -> Image.Image:
    """Add (screen) a soft coloured light."""
    layer = Image.new("RGBA", base.size, (*rgb, 255))
    layer.putalpha(radial(cx, cy, rx, ry, peak, base.size))
    lit = Image.alpha_composite(base, layer)
    return Image.blend(base, lit, 1.0)


def paste_sprite(canvas: Image.Image, sprite: Image.Image, scale: float, ax: float, ay: float, x: float, y: float, angle=0.0):
    """Paste `sprite` (anchor ax, ay in sprite px) scaled by `scale`, anchor at canvas (x, y) (1x px), rotated ccw degrees."""
    s = scale * SS
    sp = sprite.resize((max(1, round(sprite.width * s)), max(1, round(sprite.height * s))), Image.LANCZOS)
    ax, ay = ax * s, ay * s
    if angle:
        # Pad so the anchor is the centre, then rotate about it.
        r = math.ceil(max(math.hypot(ax, ay), math.hypot(sp.width - ax, ay), math.hypot(ax, sp.height - ay), math.hypot(sp.width - ax, sp.height - ay)))
        pad = Image.new("RGBA", (2 * r, 2 * r), (0, 0, 0, 0))
        pad.paste(sp, (round(r - ax), round(r - ay)))
        sp = pad.rotate(angle, resample=Image.BICUBIC)
        ax = ay = r
    canvas.alpha_composite(sp, (round(x * SS - ax), round(y * SS - ay)))


def shadowed(sprite: Image.Image, blur: float, alpha: float, dx: float, dy: float, color=(20, 10, 10)) -> tuple[Image.Image, int]:
    """The sprite over its own soft drop shadow; returns (image, padding added each side)."""
    pad = round(blur * 3 + max(abs(dx), abs(dy)))
    out = Image.new("RGBA", (sprite.width + 2 * pad, sprite.height + 2 * pad), (0, 0, 0, 0))
    sh = Image.new("RGBA", sprite.size, (*color, 255))
    sh.putalpha(sprite.getchannel("A").point(lambda v: round(v * alpha)))
    out.alpha_composite(sh, (round(pad + dx), round(pad + dy)))
    out = out.filter(ImageFilter.GaussianBlur(blur))
    out.alpha_composite(sprite, (pad, pad))
    return out, pad


def save_jpg(img: Image.Image, rel: str):
    path = OUT / rel
    path.parent.mkdir(parents=True, exist_ok=True)
    img.convert("RGB").resize((W, H), Image.LANCZOS).save(path, quality=84, optimize=True, progressive=True)
    print(f"{rel}: {path.stat().st_size // 1024} KB")


def save_png(img: Image.Image, rel: str):
    path = OUT / rel
    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path, optimize=True)
    print(f"{rel}: {img.size} {path.stat().st_size // 1024} KB")


def cells(sheet: Image.Image, cw: int, ch: int, n: int):
    return [sheet.crop((i * cw, 0, (i + 1) * cw, ch)) for i in range(n)]


# ---------------------------------------------------------------------------
# Make a Wish
# ---------------------------------------------------------------------------
# The wide plate at WISH_SCALE, cropped from (WISH_OX, WISH_OY). The cake top
# (plate (1155, 755), radii (435, 175)) lands at CAKE below.
WISH_SCALE = 0.52
WISH_OX, WISH_OY = 0, 10
CAKE = (1155 * WISH_SCALE - WISH_OX, 755 * WISH_SCALE - WISH_OY, 435 * WISH_SCALE, 175 * WISH_SCALE)
# Candle sprites: 300×700 cells, wick tip (150, 61), base 659; drawn at CANDLE_K.
CANDLE_K = 1 / 3


def wish():
    dark = load("wish/kitchen-dark-wide.webp")
    lit = load("wish/kitchen-lit-wide.webp")
    d = place(dark, WISH_SCALE, WISH_OX, WISH_OY)
    l = place(lit, WISH_SCALE, WISH_OX, WISH_OY)
    # Candlelight: the lit plate shows through around the cake, warmer than
    # the lamp, fading out into the moonlit room.
    cx, cy, rx, ry = CAKE
    l = tint(l, (255, 196, 140), 0.35)
    l = ImageEnhance.Brightness(l).enhance(0.95)
    mask = radial(cx, cy - 40, 560, 420, 1.0)
    img = Image.composite(l, d, mask)
    # The glow of the flames themselves, above the cake top.
    img = glow(img, cx, cy - 70, 420, 260, (255, 170, 80), 0.32)
    img = glow(img, cx, cy - 120, 200, 140, (255, 214, 150), 0.22)
    # Keep the top and corners deep so the headline reads.
    shade = Image.new("RGBA", img.size, (8, 10, 30, 255))
    v = Image.linear_gradient("L").resize(img.size).point(lambda t: round(150 * max(0, 1 - t / 255 / 0.36) ** 1.4))
    img = Image.composite(shade, img, v)
    edge = Image.new("L", img.size, 0)
    edge.paste(radial(cx, cy - 40, 900, 560, 1.0))
    edge = edge.point(lambda t: round(120 * (1 - t / 255)))
    img = Image.composite(shade, img, edge)
    save_jpg(img, "wish/backdrop.jpg")

    sheet = load("wish/candles.webp")
    names = [str(i) for i in range(10)] + ["plain"]
    for name, cell in zip(names, cells(sheet, 300, 700, 11)):
        c = cell.resize((round(300 * CANDLE_K), round(700 * CANDLE_K)), Image.LANCZOS)
        # Lit from its own flame: warm and bright at the top, falling off below.
        grad = Image.linear_gradient("L").resize(c.size)
        warm = tint(c, (255, 200, 140), 0.35)
        deep = ImageEnhance.Brightness(tint(c, (200, 120, 90), 0.5)).enhance(0.62)
        c = Image.composite(deep, warm, grad)
        save_png(c, f"wish/candle-{name}.png")


# ---------------------------------------------------------------------------
# The Surprise
# ---------------------------------------------------------------------------
SURPRISE_SCALE = 0.5
SURPRISE_OX, SURPRISE_OY = 0, 30
FLAG_K = 0.4  # flags.webp cells 360×480, hem y 56, tip y 349, width 306


def surprise():
    room = load("surprise/room-lit-wide.webp")
    img = place(room, SURPRISE_SCALE, SURPRISE_OX, SURPRISE_OY)
    # The moment the lights hit: a touch brighter and warmer in the middle.
    img = glow(img, 600, 330, 700, 420, (255, 236, 200), 0.18)
    # Poppers going off from the bottom corners (mouths aim up and in).
    left = load("surprise/popper-left.webp")
    right = load("surprise/popper-right.webp")
    k = 0.3
    ls, lp = shadowed(left, 14, 0.35, 10, 18)
    rs, rp = shadowed(right, 14, 0.35, -10, 18)
    # Anchor on the mouth: left (1260, 180), right (315, 205).
    paste_sprite(img, ls, k, 1260 + lp, 180 + lp, 200, 470, -6)
    paste_sprite(img, rs, k, 315 + rp, 205 + rp, 1000, 470, 6)
    # Muzzle flashes.
    img = glow(img, 205, 465, 140, 110, (255, 240, 190), 0.55)
    img = glow(img, 995, 465, 140, 110, (255, 240, 190), 0.55)
    save_jpg(img, "surprise/backdrop.jpg")

    sheet = load("surprise/flags.webp")
    for i, cell in enumerate(cells(sheet, 360, 480, 6)):
        c = cell.crop((0, 30, 360, 380))  # hem (y 56) → y 26; tip (349) → y 319
        save_png(c.resize((round(360 * FLAG_K), round(350 * FLAG_K)), Image.LANCZOS), f"surprise/flag-{i}.png")


# ---------------------------------------------------------------------------
# Balloon Release
# ---------------------------------------------------------------------------
HILL_SCALE = 0.5
HILL_OX, HILL_OY = 0, 45
POST = (752 * HILL_SCALE - HILL_OX, 876 * HILL_SCALE - HILL_OY)  # the knot on the post
BALLOON_K = 0.25  # balloons.webp cells 400×560, knot tip (200, 530)


def balloons():
    hill = load("balloons/hill-wide.webp")
    img = place(hill, HILL_SCALE, HILL_OX, HILL_OY)
    # Golden hour, a little richer; the sun's bloom.
    img = ImageEnhance.Color(img).enhance(1.08)
    img = glow(img, 1064, 374 - HILL_OY + 30, 520, 380, (255, 190, 110), 0.35)
    # A deeper sky at the top, so the writing across it reads.
    shade = Image.new("RGBA", img.size, (70, 90, 160, 255))
    v = Image.linear_gradient("L").resize(img.size).point(lambda t: round(90 * max(0, 1 - t / 255 / 0.5) ** 1.5))
    img = Image.composite(shade, img, v)

    sheet = load("balloons/balloons.webp")
    px, py = POST
    # The bunch on the post, leaning left on the breeze: (cell, knot x, knot y, scale), back to front.
    bunch = [(5, px - 190, py - 160, 0.30), (2, px - 18, py - 196, 0.29), (0, px - 105, py - 212, 0.32), (4, px - 222, py - 92, 0.27), (6, px - 62, py - 118, 0.28)]
    lines = Image.new("RGBA", img.size, (0, 0, 0, 0))
    dr = ImageDraw.Draw(lines)
    for _, bx, by, _ in bunch:
        mx, my = (bx + px) / 2 + 8, (by + py) / 2 + 10
        pts = [((1 - t) ** 2 * bx + 2 * (1 - t) * t * mx + t * t * px, (1 - t) ** 2 * by + 2 * (1 - t) * t * my + t * t * py) for t in [i / 24 for i in range(25)]]
        dr.line([(x * SS, y * SS) for x, y in pts], fill=(250, 244, 230, 220), width=2 * SS)
    img.alpha_composite(lines)
    sprites = cells(sheet, 400, 560, 8)
    for cell, bx, by, k in bunch:
        s, p = shadowed(sprites[cell], 10, 0.18, 6, 12, (90, 50, 30))
        paste_sprite(img, s, k, 200 + p, 530 + p, bx, by)
    # The envelope, tied to the post by its ribbon, leaning on the wood.
    env = load("birthday-card/envelope.webp")
    es, ep = shadowed(env, 12, 0.4, 8, 14)
    paste_sprite(img, es, 0.13, 600 + ep, 70 + ep, px + 10, py + 6, 4)
    save_jpg(img, "balloons/backdrop.jpg")

    for i, cell in enumerate(sprites):
        save_png(cell.resize((round(400 * BALLOON_K), round(560 * BALLOON_K)), Image.LANCZOS), f"balloons/balloon-{i}.png")


# ---------------------------------------------------------------------------
# Dandelion
# ---------------------------------------------------------------------------
MEADOW_SCALE = 0.5
MEADOW_OX, MEADOW_OY = 0, 45
HAND_K = 0.24  # hand-stem.webp 1400×2400; head centre (840, 189)
HEAD = (330, 215)  # where the head lands on the canvas
SEED_K = 0.25  # seeds.webp cells 256×384, bottom tip (128, 360)


def dandelion():
    meadow = load("dandelion/meadow-wide.webp")
    img = place(meadow, MEADOW_SCALE, MEADOW_OX, MEADOW_OY)
    # Deepen the sky toward the top so the glowing name stands out.
    shade = Image.new("RGBA", img.size, (30, 18, 70, 255))
    v = Image.linear_gradient("L").resize(img.size).point(lambda t: round(110 * max(0, 1 - t / 255 / 0.55) ** 1.3))
    img = Image.composite(shade, img, v)

    seeds = cells(load("dandelion/seeds.webp"), 256, 384, 6)
    hand = load("dandelion/hand-stem.webp")
    hx, hy = HEAD
    clock_back = Image.new("RGBA", img.size, (0, 0, 0, 0))
    clock_front = Image.new("RGBA", img.size, (0, 0, 0, 0))
    rnd = random.Random(7)
    n = 170
    golden = math.pi * (3 - math.sqrt(5))
    seed_scale = 0.8 * HAND_K  # tip to parachute ≈ the clock radius (300 hand px)
    for i in range(n):
        u = 1 - 2 * (i + 0.5) / n
        r = math.sqrt(max(0, 1 - u * u))
        th = i * golden
        dx, dy, dz = r * math.cos(th), -u, r * math.sin(th)
        if dy > 0.72:
            continue  # the stem
        # Part blown: the upper right, downwind of the breath, is thinning.
        ang = math.atan2(dy, dx)
        if -1.6 < ang < 0.1 and rnd.random() < 0.6:
            continue
        L = math.hypot(dx, dy) or 1
        deg = math.degrees(math.atan2(dx / L, -dy / L))  # 0 = straight up, cw
        layer = clock_front if dz >= 0 else clock_back
        cell = seeds[rnd.randrange(6)]
        if dz < 0:
            cell = ImageEnhance.Brightness(cell).enhance(0.7)
        # Seeds pointing at (or away from) us are seen end-on: shorter.
        fore = max(0.22, L)
        cell = cell.resize((256, round(384 * fore)), Image.LANCZOS)
        paste_sprite(layer, cell, seed_scale * (0.92 + rnd.random() * 0.12), 128, 360 * fore, hx + dx * 9, hy + dy * 6, -deg)
    img.alpha_composite(clock_back)
    # A soft rim of dusk on the hand.
    hs, hp = shadowed(hand, 20, 0.35, 0, 24, (20, 10, 40))
    paste_sprite(img, hs, HAND_K, 840 + hp, 189 + hp, hx, hy)
    img.alpha_composite(clock_front)
    img = glow(img, hx, hy, 120, 120, (255, 236, 220), 0.25)
    save_jpg(img, "dandelion/backdrop.jpg")

    for i, cell in enumerate(seeds):
        c = cell.crop((0, 0, 256, 384)).resize((round(256 * SEED_K), round(384 * SEED_K)), Image.LANCZOS)
        save_png(c, f"dandelion/seed-{i}.png")


if __name__ == "__main__":
    wish()
    surprise()
    balloons()
    dandelion()
