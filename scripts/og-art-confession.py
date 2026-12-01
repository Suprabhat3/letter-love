"""Cut the Confession scenes' painted art into link-preview art (public/og/).

Satori draws PNG and JPEG but not WebP, so the previews' art is prepared
here. Writes:

  public/og/cafe/backdrop.jpg         the rainy café table, the folded note
                                      slid out from under the cup
  public/og/drafts/backdrop.jpg       the 2 a.m. bedroom in its "after send"
                                      light, the hands holding (no) phone
  public/og/drafts/thumbs.png         the thumb tips, drawn over the phone
  public/og/train/backdrop.jpg        the carriage window at dusk, misted,
                                      the traveller holding up the note
  public/og/butterflies/backdrop.jpg  the golden meadow, the open jar on the
                                      stump, its lid in the grass, the tag
  public/og/butterflies/fly-<n>.png   one butterfly per colour, open and
                                      half-raised wings (fly-<n>b.png)

The geometry constants below are mirrored in
components/og/scenes/confession.tsx; change them together. Idempotent: run
`python -I scripts/og-art-confession.py` from the repo root.
"""

import math
import random
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
W, H = 1200, 630
MAX_BYTES = 220_000

# ---------------------------------------------------------------------------
# Geometry shared with confession.tsx
# ---------------------------------------------------------------------------

# Café: the folded note (its outside panel) and the cup that held it down.
NOTE_CX, NOTE_CY, NOTE_W, NOTE_TILT = 515, 408, 430, -6
CUP_CX, CUP_CY, CUP_W = 838, 236, 340

# Drafts: the phone, as a box on the preview.
PHONE_X, PHONE_Y, PHONE_H = 540, 24, 592
PHONE_W = round(PHONE_H * 800 / 1640)

# Train: the carriage plate's scale/offset, and the traveller.
CARRIAGE_SCALE, CARRIAGE_TOP = 0.5, -18
TRAVELLER_CX, TRAVELLER_TOP, TRAVELLER_W = 690, 16, 340

# Butterflies: the jar's scale and where its base stands; the enlarged tag.
JAR_SCALE = 0.205
MEADOW_TOP = 44  # rows cropped off the 1200 × 675 plate
TAG_SCALE = 0.4


def load(rel: str) -> Image.Image:
    return Image.open(PUBLIC / rel).convert("RGBA")


def fit_w(img: Image.Image, width: float) -> Image.Image:
    return img.resize((round(width), round(img.height * width / img.width)), Image.LANCZOS)


def scaled(img: Image.Image, s: float) -> Image.Image:
    return img.resize((max(1, round(img.width * s)), max(1, round(img.height * s))), Image.LANCZOS)


def paste(base: Image.Image, sprite: Image.Image, x: float, y: float) -> None:
    base.alpha_composite(sprite, (round(x), round(y)))


def shadow_of(sprite: Image.Image, blur: float, opacity: float, color=(20, 10, 5)) -> Image.Image:
    """A soft shadow the shape of `sprite`, padded by 3×blur on every side."""
    pad = round(blur * 3)
    a = sprite.getchannel("A").point(lambda v: round(v * opacity))
    canvas = Image.new("L", (sprite.width + pad * 2, sprite.height + pad * 2), 0)
    canvas.paste(a, (pad, pad))
    canvas = canvas.filter(ImageFilter.GaussianBlur(blur))
    out = Image.new("RGBA", canvas.size, color + (0,))
    out.putalpha(canvas)
    return out


def drop(base, sprite, x, y, blur, opacity, dx=0, dy=0, color=(20, 10, 5)):
    """Paste `sprite` at (x, y) over its own soft shadow, offset (dx, dy)."""
    sh = shadow_of(sprite, blur, opacity, color)
    pad = round(blur * 3)
    paste(base, sh, x - pad + dx, y - pad + dy)
    paste(base, sprite, x, y)


def place_centered(base, sprite, cx, cy, **shadow):
    x, y = cx - sprite.width / 2, cy - sprite.height / 2
    if shadow:
        drop(base, sprite, x, y, **shadow)
    else:
        paste(base, sprite, x, y)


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


def glow(base: Image.Image, cx, cy, rx, ry, color, strength: int) -> None:
    """Screen a soft coloured light onto `base`."""
    light = Image.new("RGBA", base.size, color + (0,))
    light.putalpha(radial(base.size, cx, cy, rx, ry, strength, 0))
    flat = Image.new("RGBA", base.size, (0, 0, 0, 255))
    flat.alpha_composite(light)
    rgb = ImageChops.screen(base.convert("RGB"), flat.convert("RGB"))
    base.paste(rgb.convert("RGBA"))


def darken(base: Image.Image, mask: Image.Image, color=(0, 0, 0)) -> None:
    """Lay `color` over `base` through the L `mask`."""
    shade = Image.new("RGBA", base.size, color + (0,))
    shade.putalpha(mask)
    base.alpha_composite(shade)


def vgrad(size, stops) -> Image.Image:
    """A vertical L gradient through (t, value) stops."""
    w, h = size
    col = Image.new("L", (1, h))
    px = col.load()
    for y in range(h):
        t = y / max(1, h - 1)
        for (t0, v0), (t1, v1) in zip(stops, stops[1:]):
            if t0 <= t <= t1:
                u = (t - t0) / max(1e-6, t1 - t0)
                px[0, y] = round(v0 + (v1 - v0) * u)
                break
    return col.resize(size)


def hgrad(size, stops) -> Image.Image:
    w, h = size
    return vgrad((h, w), stops).transpose(Image.Transpose.ROTATE_90).transpose(Image.Transpose.FLIP_TOP_BOTTOM)


def save_jpg(img: Image.Image, rel: str) -> None:
    path = PUBLIC / "og" / rel
    path.parent.mkdir(parents=True, exist_ok=True)
    rgb = img.convert("RGB")
    for q in (84, 80, 76, 72):
        rgb.save(path, "JPEG", quality=q, optimize=True, progressive=True)
        if path.stat().st_size <= MAX_BYTES:
            break
    print(f"{rel}: {path.stat().st_size // 1024} KB (q{q})")


def save_png(img: Image.Image, rel: str) -> None:
    path = PUBLIC / "og" / rel
    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path, "PNG", optimize=True)
    print(f"{rel}: {path.stat().st_size // 1024} KB")


# ---------------------------------------------------------------------------
# Across the Table
# ---------------------------------------------------------------------------


def folded_note(width: float) -> Image.Image:
    """The note folded three times: the outside panel of the sheet, with the
    thickness of eight layers of paper showing along two edges."""
    sheet = load("openings/cafe/sheet-outside.webp")
    # The face you see folded: the top-right panel (creases at x 600, y 400).
    panel = sheet.crop((600, 74, 1152, 400))
    panel = fit_w(panel, width)
    t = max(3, round(width * 0.012))
    out = Image.new("RGBA", (panel.width + t * 2, panel.height + t * 2), (0, 0, 0, 0))
    d = ImageDraw.Draw(out)
    # The stacked folds under the face, a little offset and a shade darker.
    for i, tone in enumerate(((214, 198, 170), (226, 212, 186), (236, 224, 200))):
        k = (3 - i) * t * 2 // 3
        d.rounded_rectangle((k, k, k + panel.width - 1, k + panel.height - 1), radius=t * 2, fill=tone + (255,))
    out.alpha_composite(panel, (0, 0))
    # Handled: soften the light on the face a touch towards the folded edge.
    edge = hgrad(panel.size, [(0, 0), (0.75, 0), (1, 38)])
    tint = Image.new("RGBA", panel.size, (120, 90, 60, 0))
    tint.putalpha(ImageChops.multiply(edge, panel.getchannel("A")))
    out.alpha_composite(tint, (0, 0))
    # In the lamp's honey light, not white daylight.
    warm = ImageChops.multiply(out.convert("RGB"), Image.new("RGB", out.size, (255, 242, 222)))
    warm.putalpha(out.getchannel("A"))
    return warm


def cafe() -> None:
    plate = load("openings/cafe/cafe-wide.webp")
    base = plate.resize((1200, 675), Image.LANCZOS).crop((0, 22, 1200, 652))

    # The lamp's honey pool where the note lies.
    glow(base, 640, 380, 520, 280, (255, 196, 120), 46)

    note = folded_note(NOTE_W).rotate(-NOTE_TILT, resample=Image.BICUBIC, expand=True)
    place_centered(base, note, NOTE_CX, NOTE_CY, blur=9, opacity=0.5, dx=8, dy=12)

    cup = load("openings/cafe/cup.webp")
    cup = fit_w(cup.crop(cup.getchannel("A").getbbox()), CUP_W)
    # The saucer's contact shadow, away from the lamp (top-right).
    place_centered(base, cup, CUP_CX, CUP_CY, blur=14, opacity=0.55, dx=-16, dy=16)

    # Room for the sender's line along the near edge of the table.
    darken(base, vgrad(base.size, [(0, 0), (0.70, 0), (1, 150)]), (38, 18, 8))
    # A soft vignette, so the note is where the eye lands.
    darken(base, ImageChops.invert(radial(base.size, 600, 360, 820, 520, 255, 60)), (30, 16, 10))
    save_jpg(base, "cafe/backdrop.jpg")


# ---------------------------------------------------------------------------
# The Drafts
# ---------------------------------------------------------------------------


def drafts() -> None:
    plate = load("openings/drafts/room-after-wide.webp")
    base = plate.resize((1200, 675), Image.LANCZOS).crop((0, 30, 1200, 660))

    # The screen's light: cool white on the wall, blush on the duvet.
    cx = PHONE_X + PHONE_W / 2
    glow(base, cx, PHONE_Y + PHONE_H * 0.45, 330, 360, (150, 160, 255), 60)
    glow(base, cx, 600, 520, 170, (255, 92, 143), 70)
    # The left side holds the words: let the window sink into the dark.
    darken(base, hgrad(base.size, [(0, 210), (0.30, 170), (0.44, 0), (1, 0)]), (10, 12, 36))
    darken(base, ImageChops.invert(radial(base.size, 640, 330, 760, 430, 255, 0)), (8, 8, 28))

    hands = load("openings/drafts/hands.webp")
    s = PHONE_H / 1640
    hands = scaled(hands, s)
    hx, hy = PHONE_X - 600 * s, PHONE_Y - 420 * s
    paste(base, hands, hx, hy)
    save_jpg(base, "drafts/backdrop.jpg")

    # The thumb tips over the bezel: the hands' pixels inside the phone shape.
    thumbs = Image.new("RGBA", (PHONE_W, PHONE_H), (0, 0, 0, 0))
    thumbs.alpha_composite(hands, (round(hx - PHONE_X), round(hy - PHONE_Y)))
    shape = Image.new("L", thumbs.size, 0)
    ImageDraw.Draw(shape).rounded_rectangle((0, 0, PHONE_W - 1, PHONE_H - 1), radius=round(PHONE_W * 0.11), fill=255)
    thumbs.putalpha(ImageChops.multiply(thumbs.getchannel("A"), shape))
    box = thumbs.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
    print("drafts thumbs box", box)
    save_png(thumbs, "drafts/thumbs.png")


# ---------------------------------------------------------------------------
# The Last Train
# ---------------------------------------------------------------------------


def train() -> None:
    carriage = load("openings/train/carriage-wide.webp")
    cw = round(carriage.width * CARRIAGE_SCALE)
    ch = round(carriage.height * CARRIAGE_SCALE)
    carriage = carriage.resize((cw, ch), Image.LANCZOS)
    # The window opening, in preview pixels (carriage-wide: 211, 90, 2220, 944).
    wx0, wy0 = 211 * CARRIAGE_SCALE, 90 * CARRIAGE_SCALE + CARRIAGE_TOP
    wx1, wy1 = 2220 * CARRIAGE_SCALE, 944 * CARRIAGE_SCALE + CARRIAGE_TOP

    # The platform, as the window frames it, a little into the night.
    platform = load("openings/platform.webp")
    pw = 1240
    platform = fit_w(platform, pw)
    base = Image.new("RGBA", (W, H), (30, 34, 44, 255))
    paste(base, platform, (W - pw) * 0.42, wy1 - platform.height + 70)
    base = ImageEnhance.Brightness(base).enhance(0.8)
    lamps = [(0.2, 0.33), (0.505, 0.29), (0.805, 0.33)]
    for fx, fy in lamps:
        glow(base, (W - pw) * 0.42 + pw * fx, wy1 - platform.height + 70 + platform.height * fy, 120, 120, (255, 190, 110), 70)

    # The traveller, on the platform, holding the note up to the window.
    trav = fit_w(load("openings/traveller.webp"), TRAVELLER_W)
    paste(base, trav, TRAVELLER_CX - TRAVELLER_W / 2, TRAVELLER_TOP)

    # The glass: rain-misted, wiped clear where they look through.
    win = (round(wx0), round(wy0), round(wx1), round(wy1))
    mist = Image.new("RGBA", base.size, (176, 196, 200, 0))
    m = Image.new("L", base.size, 0)
    m.paste(118, win)
    clear = radial(base.size, 600, 300, 380, 230, 255, 0)
    m = ImageChops.subtract(m, clear.point(lambda v: round(v * 0.85)))
    mist.putalpha(m.filter(ImageFilter.GaussianBlur(6)))
    base.alpha_composite(mist)
    rand = random.Random("last-train")
    rain = Image.new("RGBA", base.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(rain)
    for _ in range(90):
        x = rand.uniform(win[0], win[2])
        y = rand.uniform(win[1], win[3])
        if ((x - 600) / 380) ** 2 + ((y - 300) / 230) ** 2 < 1:
            continue  # wiped clear
        ln = rand.uniform(6, 26)
        d.line((x, y, x - 1, y + ln), fill=(230, 240, 238, rand.randint(30, 80)), width=1)
        d.ellipse((x - 1.6, y + ln - 1.6, x + 1.6, y + ln + 1.6), fill=(240, 246, 244, rand.randint(40, 100)))
    base.alpha_composite(rain)

    # The carriage in front, lamp-lit.
    paste(base, carriage, 0, CARRIAGE_TOP)
    glow(base, 40, 60, 260, 220, (255, 190, 110), 40)
    # Room for the sender's line on the panelling below the sill.
    darken(base, vgrad(base.size, [(0, 0), (0.74, 0), (1, 150)]), (16, 9, 6))
    save_jpg(base, "train/backdrop.jpg")
    print("train window", win)


# ---------------------------------------------------------------------------
# Jar of Butterflies
# ---------------------------------------------------------------------------

JAR_NECK = (424, 112, 442)
JAR_BODY = (149, 520, 686, 1047)
JAR_BASE = (421, 1245)
STUMP = (1195, 931, 197, 39)  # meadow-wide: stump-top centre and radii
TAG_EYE = (688, 352)  # the tag's eyelet, in jar pixels
TAG_BOX = (590, 300, 880, 700)  # where the painted tag hangs, in jar pixels


def butterfly(kind: int, frame: int, width: int) -> Image.Image:
    sheet = load("openings/butterflies/butterflies.webp")
    cell = sheet.crop((frame * 256, kind * 256, frame * 256 + 256, kind * 256 + 256))
    cell = cell.crop(cell.getchannel("A").getbbox())
    return fit_w(cell, width) if frame == 0 else scaled(cell, width / 230)


def tag_sprite() -> Image.Image:
    """The painted kraft tag, lifted off the jar (glass and ribbon left behind)."""
    jar = load("openings/butterflies/jar-front.webp")
    c = jar.crop(TAG_BOX)
    px = c.load()
    m = Image.new("L", c.size, 0)
    mp = m.load()
    for y in range(c.height):
        for x in range(c.width):
            r, g, b, a = px[x, y]
            if a > 180 and r - b > 40 and g - b > 15 and r < 245:
                mp[x, y] = 255
    # Drop the stray glass glints: keep only what survives an opening.
    m = ImageChops.multiply(m, m.filter(ImageFilter.MinFilter(9)).filter(ImageFilter.MaxFilter(13)))
    c.putalpha(ImageChops.multiply(c.getchannel("A"), m.filter(ImageFilter.GaussianBlur(0.6))))
    return c


def butterflies() -> None:
    plate = load("openings/butterflies/meadow-wide.webp")
    base = plate.resize((1200, 675), Image.LANCZOS).crop((0, MEADOW_TOP, 1200, MEADOW_TOP + H))
    sx, sy = STUMP[0] / 2, STUMP[1] / 2 - MEADOW_TOP

    J = JAR_SCALE
    jx = sx - JAR_BASE[0] * J
    jy = sy - JAR_BASE[1] * J + STUMP[3] / 2 * 0.1
    back = scaled(load("openings/butterflies/jar-back.webp"), J)
    front = scaled(load("openings/butterflies/jar-front.webp"), J)

    # The jar's shadow on the stump, away from the sun.
    sh = Image.new("L", base.size, 0)
    ImageDraw.Draw(sh).ellipse((sx - 70, sy - 12, sx + 46, sy + 12), fill=150)
    darken(base, sh.filter(ImageFilter.GaussianBlur(8)), (60, 30, 30))

    paste(base, back, jx, jy)
    # A few still inside, the rest already out (drawn by the preview).
    rand = random.Random("jar")
    bx0, by0, bx1, by1 = (v * J for v in JAR_BODY)
    for i in range(6):
        k = rand.randrange(6)
        f = butterfly(k, rand.choice((0, 1)), rand.randint(30, 38))
        f = f.rotate(rand.uniform(-35, 35), resample=Image.BICUBIC, expand=True)
        x = jx + bx0 + 6 + (bx1 - bx0 - 12 - f.width) * ((i % 3) / 2 * 0.8 + rand.uniform(0, 0.2))
        y = jy + by0 + (by1 - by0 - f.height) * (0.25 + 0.7 * (i // 3) / 1 * 0.6 + rand.uniform(0, 0.15))
        paste(base, f, x, y)
    paste(base, front, jx, jy)

    # The lid, twisted off, leaning in the grass at the stump's foot.
    lid = scaled(load("openings/butterflies/jar-lid.webp"), J * 0.95).rotate(24, resample=Image.BICUBIC, expand=True)
    place_centered(base, lid, sx - 132, sy + 44, blur=5, opacity=0.45, dx=-6, dy=6, color=(50, 25, 20))

    # The tag, swung round to face us, larger than life.
    tag = tag_sprite()
    T = TAG_SCALE
    tag = scaled(tag, T)
    ex = jx + TAG_EYE[0] * J
    ey = jy + TAG_EYE[1] * J
    tx = ex - (TAG_EYE[0] - TAG_BOX[0]) * T
    ty = ey - (TAG_EYE[1] - TAG_BOX[1]) * T
    drop(base, tag, tx, ty, blur=6, opacity=0.4, dx=-5, dy=6, color=(60, 30, 20))
    print("butterflies eyelet", round(ex), round(ey), "tag origin", round(tx), round(ty))

    # Warm the sun side, and settle the bottom for the sender's line.
    glow(base, 860, 250, 380, 260, (255, 190, 120), 40)
    darken(base, vgrad(base.size, [(0, 0), (0.72, 0), (1, 160)]), (40, 18, 30))
    save_jpg(base, "butterflies/backdrop.jpg")

    for k in range(6):
        save_png(butterfly(k, 0, 64), f"butterflies/fly-{k}.png")
        save_png(butterfly(k, 1, 64), f"butterflies/fly-{k}b.png")


if __name__ == "__main__":
    cafe()
    drafts()
    train()
    butterflies()
