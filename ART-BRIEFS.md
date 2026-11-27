# LetterLove — art briefs for the landing page chapters

You already made `hero-background.png`: the cherry tree, the meadow, the
mailbox and the fence, with a transparent sky. These four new paintings
continue that scene through one day, so a visitor scrolling down sees:

| Chapter | Time of day | File |
|---|---|---|
| 1. Hero (done) | Spring afternoon | `hero-background.png` |
| 2. "Tell us one small thing" | Golden hour, indoors | `ch2-desk.png` |
| 3. "How they'll open it" | Sunset | `ch3-sunset.png` |
| 4. "The next reason to write" | Dusk | `ch4-dusk.png` |
| 5. "Your turn" (finale and footer) | Night | `ch5-night.png` |

## Rules for all four images

**Style: match `hero-background.png` exactly.**
- Hand-drawn, slightly uneven graphite pencil lines.
- Soft watercolour washes with visible paper grain.
- The same brush scale and line weight.
- It should look like the next page of the same picture book.

**What not to include**
- No people or animals. If any characters appear, the site adds them in code.
- No text, letters, numbers, logos or signatures.
- No glossy 3D, lens flare, neon, or photographic depth of field.
- No hard black. The darkest tone, even at night, is a deep warm plum-grey.

**Palette: the hero's.** Rose pink, blush, warm beige grass, plum-brown wood,
soft pink hills. Each chapter adds only its own light:
- golden hour: honey and apricot;
- sunset: coral and peach;
- dusk: lilac and mauve;
- night: indigo and plum, with warm lantern-yellow highlights.

**Transparent sky (`ch3`, `ch4`, `ch5`).**
- The sky must be fully transparent (alpha 0), with clean edges around leaves and fence tops. The site paints the sky, its gradient, clouds, stars and fireflies in code.
- Light the painted objects as if that chapter's sky were behind them, using these colours:

| Chapter | Sky top | Horizon |
|---|---|---|
| Sunset | `#F4A99A` | `#FCD9C2` |
| Dusk | `#A995C4` | `#F1C3CC` |
| Night | `#2B2748` | `#4D4170` |

**The three zones of a wide band.** On phones and other screen shapes, the site cuts each wide band (`ch3`, `ch4`, `ch5`) into three parts:

| Zone | Width | Behaviour on screen |
|---|---|---|
| Left | 0–46% | pinned to the screen's left edge |
| Middle | 46–84% | stretched sideways to fill the space |
| Right | 84–100% | pinned to the screen's right edge |

The middle zone gets stretched, so it may contain only meadow, grass and distant hills. Put no objects there (trees, posts, buildings, flowers) and nothing with a recognisable shape that would look wrong when stretched.

**Moving parts.** The site animates foliage and grass by bending them gently in code.
- Leave a little breathing room around anything that should sway, such as a canopy or tall grass.
- Never let a moving element (leaves, grass tips) overlap a fixed one (post, mailbox, lantern pole).

**Delivery**
- PNG, sRGB.
- `ch2`: no transparency.
- `ch3`–`ch5`: transparent sky as above.
- Size: at least the sizes listed below, and larger is fine if the ratio stays the same.

---

## `ch2-desk.png`: golden hour, the writing desk (opaque)

**Size:** 2400 × 1500 (16:10). The section is about one screen tall.

**Story.** The letter from the hero has been read. Now it's the visitor's turn
to write back, at a desk by the window in late-afternoon light.

**Composition**

```
+------------------------------------------------------------+
|  soft wall, quiet          |   WINDOW (right 55%)          |
|  (text goes here)          |   view: the same cherry tree  |
|                            |   and meadow, in golden light |
|  low detail, warm          |                               |
|  plaster, maybe a faint    |                               |
|  light patch from the      |-------------------------------|
|  window                    |  desk: right of centre,       |
|----------------------------+  EMPTY SPACE for the letter    |
|  desk front edge across the full width, wood grain         |
+------------------------------------------------------------+
```

- **Left 45%, top 65%: quiet.** Warm plastered wall in apricot and blush, almost empty. The headline, an input field and some buttons sit here, so keep the detail very low. One small thing on the wall is fine, such as a pinned polaroid outline with no photo content, placed near the top-left corner.
- **Window: right half, upper area.**
  - A simple wooden frame, open, with a thin sheer curtain on its left edge.
  - The view outside is the hero's cherry tree and meadow, smaller and further away, lit gold.
  - Low sun from the right, so the light comes into the room from the right.
- **Desk: bottom 35% of the image, across the full width.**
  - Warm wood in the bark tone `#6E4B57`, lightened by the golden light.
  - Seen slightly from above.
- **The empty space.** A clear rectangle of empty desk, about 22% of the image wide and 30% tall, centred at about 68% across and 72% down. The letter (a real web element, about 420×540 px) is placed here. Keep this spot plain wood with soft window light falling on it, and put no objects in it.
- **Desk props** sit around the empty space, never in it:
  - a cup of chai with a little steam (left of the space);
  - a pencil and an old fountain pen;
  - a small jar of pressed cherry blossoms;
  - two or three stamps;
  - a sealed envelope with a pink wax heart, half under the space's lower-left corner.
- **Light.** Long golden shafts from the window falling diagonally across the desk, plus a few loose blossom petals on the desk.

---

## `ch3-sunset.png`: sunset meadow (transparent sky)

**Size:** 2400 × 1030 (2.33:1, the same shape as the hero).

**Story.** The site shows its "opening scenes" here (animated envelopes, roses,
constellations), in a big framed screen floating in the middle of the
section, above the meadow. The art is the stage around that screen.

**Composition**
- **Left zone (0–46%):** a smaller cherry tree at the left edge. Its canopy reaches at most 30% into the image, with petals lit coral by the sunset.
- **Middle zone (46–84%):** rolling meadow and distant hills only, under rim light from the setting sun. Keep the upper 60% of the image fully transparent across the whole middle, because the floating screen sits there.
- **Right zone (84–100%):** a wooden signpost with two blank boards (no text), and some wildflowers.
- **Bottom band (bottom 12%):** taller grass across the full width. It is drawn in front of everything, so make it a clear foreground layer.
- **Light:** the low sun on the right, near the horizon (not drawn, since the sky is code). Warm coral rim light on the right side of every object, with long shadows falling left.

---

## `ch4-dusk.png`: dusk meadow with a clothesline (transparent sky)

**Size:** 2400 × 1030 (2.33:1).

**Story.** Upcoming occasions (New Year, Valentine's Day, Holi…) hang as
envelopes on a clothesline. The line itself and the hanging envelopes are
drawn in code, so the art supplies only what holds the line up.

**Composition**
- **Left zone:** a short wooden post at about 6% across. Its top is at about 30% down, with a small iron hook near the top. The code ties the line to that hook.
- **Right zone:** a matching post at about 94% across, with its hook at the same height.
- **Middle zone:** meadow only, with nothing above the grass line. Keep the area between the posts, from 25% to 70% down, completely transparent, because the line and the envelopes hang there.
- **Ground:** the hero's fence continues low along the back, in the left and right zones only. A few lavender and pink wildflowers.
- **Light:** sun gone. Cool lilac ambient light, soft and low-contrast. A faint warm glow on the right horizon.

**Give me the hook positions** (pixel x and y of each) along with the file.

---

## `ch5-night.png`: night meadow and the mailbox (transparent sky)

**Size:** 2400 × 1030 (2.33:1).

**Story.** The finale. The visitor types who their letter is for, seals it,
and the envelope flies into the mailbox. Paper lanterns rise in code. The
footer sits below this band.

**Composition**
- **Left zone:** the cherry tree, the same tree as the hero, now at night. A dark plum canopy with blossoms catching moonlight. A string of small warm fairy-light bulbs hangs in one gentle swag through its lower branches.
- **Middle zone:** meadow only, dark plum-green grass with cool moonlit tips. Keep the upper 65% fully transparent.
- **Right zone: the hero's mailbox, the same design, at night.**
  - The door is closed and the flag is down. The code opens both, as in the hero.
  - Draw the door as a clean, separate shape with a clear outline, because it is cut out and animated.
  - A small paper lantern glows on the post.
  - The fence continues behind it.
- **Bottom band (bottom 12%):** dark foreground grass, a clear front layer.
- **Light:** moonlight from the upper left (cool, lilac-white). Warm yellow pools only around the fairy lights and the mailbox lantern.

**Give me with the file:**
- the mailbox door box (x0, y0, x1, y1, corner radius);
- the flag's pivot point.

The hero's numbers are an example: door `x0 1709, x1 1774, y0 497, y1 588, r 30`, flag pivot `(1830, 548)`.
