# LetterLove — art briefs for the birthday openings

Four full-screen "opening scenes" play before the recipient reads a birthday
letter. Each one is a short interactive moment. These briefs ask for the
paintings behind and around that moment. Flames, smoke, confetti, glow, wind,
strings, particles, motion and **all text** are made in code.

| Scene | Mood | Folder |
|---|---|---|
| 1. Make a Wish | Intimate, candlelit night kitchen | `public/openings/wish/` |
| 2. The Surprise | Loud, a living room party | `public/openings/surprise/` |
| 3. Balloon Release | Joyful, golden hour hilltop | `public/openings/balloons/` |
| 4. Dandelion | Quiet, violet dusk meadow | `public/openings/dandelion/` |
| The birthday card (the letter) | Shared by all four | `public/openings/birthday-card/` |

---

## Family style (all four scenes)

**One painter, four kinds of light.** Unlike the confession openings, these four
belong together. Paint them all as **soft gouache with visible brush texture**,
cinematic lighting and gentle depth-of-field blur on the far background. Picture
a frame from a hand-painted animated film, not a photograph and not flat vector
art. The scenes differ in their light and palette (given per scene), not in
technique.

Keep the brushwork **calm in the play areas** (described per scene) so code-drawn
text, flames and particles stay readable on top.

---

## Rules for every file

**Content**
- No text, letters, logos, brand marks or signatures anywhere. Every tag, flag, card and banner is blank, because the code writes on them. **The only exception is the number candles in 1c.**
- People: **hands, sleeves and partial figures only**, so anyone can picture themselves. Keep skin tones neutral and warm (a mid-tone that reads well in every light here), and sleeves plain.
- No recognisable landmarks, products or characters. No licensed party goods (no cartoon characters on plates, balloons or wrap).
- No lens flare, chromatic aberration, watermark or frame border.

**Screens are every shape.** The scenes run on phones held upright (about 9:19.5), tablets, laptops and ultrawide monitors. Most recipients open on a phone, so:
- **Every opaque background plate comes in two framings: landscape `-wide` (16:9) and portrait `-tall` (9:16).** Recompose the portrait version for portrait: move objects in and stack them vertically. Don't just crop the wide one. Both show the same place, light and objects.
- Code scales each plate to cover the screen with about 18% extra for camera drift. Keep important things out of the outer 8% of every edge.
- **Paired plates** (a dark and a lit version of the same room) must line up **pixel for pixel**: the same camera, the same objects in the same places. Only the light changes, plus any extra decorations named in the brief. Code crossfades between them, so any shift shows as a wobble.

**Sprites (transparent files)**
- PNG with real alpha. Clean anti-aliased edges, no white or dark halo, no matte fringe.
- Leave at least 4% empty padding on every side so nothing touches the edge of the canvas.
- Light each sprite the way its scene's plate lights it (direction and colour are given per scene).
- **Sprite sheets:** every cell is the same size, and the object sits in the **same spot in every cell** (the same baseline, the same attachment point), so code can swap or line them up.
- Hands that enter from a frame edge must leave the canvas **cleanly through that edge** (the sleeve cut by the canvas border, not faded out).

**Delivery**
- PNG, sRGB, at the exact pixel sizes listed. Larger is fine only at the same ratio. We convert to WebP ourselves.
- Use the file names exactly as written. Put each scene's files in its folder.
- Each scene has a **"Report back"** list of pixel coordinates the code needs. Send them in a short text file named `anchors.md` in the scene's folder. (We double-check them against the images, but they save a lot of time.)

---

## 1. Make a Wish — `public/openings/wish/`

**Palette.** Night: moonlight blue `#2B3550`, deep shadow `#141826`, cool
highlights `#9FB2D6`. Candlelight is added in code (`#FFB55A`). Lights-on
version: warm kitchen honey `#F2C98A`, cream `#FFF3DE`, soft wood `#B07A4F`,
berry accents `#C2405A`.

**The moment (done in code).**
1. A dark kitchen at night. A birthday cake waits on the table, lit only by the moon through a window.
2. A hand holding a match comes in. The recipient **drags it across the matchbox's striker** to light it.
3. They **carry the flame to each candle**. The candles are **number candles showing their age** ("2" "7"), or three plain candles if no age was given. The room warms with every candle lit (a code glow on top of the dark plate).
4. "Make a wish." They **blow into the mic** (or press and hold). The flames lean, flicker and go out.
5. The smoke curls up and writes their name. **The kitchen lights come on** (crossfade to the lit plate), and an envelope is resting against the cake plate.

**Camera.** Seated at the table, looking down at the cake at about 30°. The cake
is close and large: this is the hero of the frame.

### 1a. `kitchen-dark-wide.png` 2400 × 1350 and `kitchen-dark-tall.png` 1350 × 2400 (opaque)

- **The cake:** one round, single-tier cake on a simple cake stand or plate on a wooden table. Smooth cream frosting, a piped shell border round the top edge, a few berries and tiny sugar pearls **on the rim only**.
  - **⚠ The top of the cake must be flat, smooth, plain frosting with no decoration.** The code writes "Happy Birthday {name}" in icing there and stands the candles on it.
  - wide: cake top centred at about 50% across, 58% down. The top ellipse is about 34% of the width.
  - tall: cake top centred at about 50% across, 56% down. The top ellipse is about 66% of the width.
- **Around it:** a folded napkin, a couple of small plates with forks, a little vase of wildflowers off to one side. A window behind, with the moon or a moonlit sky (no visible city or landmarks), and the dim shapes of a kitchen: cabinets, a hanging pendant lamp (off), a kettle.
- **⚠ The play area:** keep a clear area **above the cake top** (up to about 30% of the frame height) fairly dark and plain, because the smoke writes the name there. Keep a clear spot on the table to the lower right of the cake for the matchbox (1d).
- **Light:** only cool moonlight from the window behind (rim light on the cake and table edges). Everything else is deep, soft shadow. **It must still read as a cake on a table at a glance**, so don't go too black: the darkest areas around `#141826`.

### 1b. `kitchen-lit-wide.png` and `kitchen-lit-tall.png` (opaque, same sizes)

- **Exactly the same frame as 1a** (see "Paired plates" above): the same cake, table, window and kitchen, now with the pendant lamp on and the kitchen glowing warm.
- **Something has changed:** someone decorated while the lights were off. Add a string of paper garland or paper stars across the window, two or three balloons tied to a chair back, and a small wrapped gift on the counter. Keep these **away from the cake and the area above it**.
- Leave the cake's top just as plain. Candles are not painted (they are 1c).
- **Leave no envelope.** The envelope is a sprite (see the card section).

### 1c. `candles.png` 3300 × 700 (transparent sprite sheet, 11 cells of 300 × 700)

- Cells 1–10: **number candles "0" to "9"**, left to right. Cell 11: a plain, thin, spiral-striped candle (used when no age is given; the code repeats it three times).
- **Unlit**, with a short black wick. Pastel wax in different colours per digit (blush, butter, mint, sky, lilac and so on) with a soft satin sheen and a little colour drip at the top.
- **Every cell:** the candle stands on the same baseline (its bottom 40 px above the bottom of the cell) and its **wick tip is at the same point**: centred, 60 px below the top of the cell. The digit faces the viewer, seen from the same 30° down as the cake. Each digit is about 200 px tall; the plain candle is the same height and about 60 px wide.
- Lit neutrally (soft and even, from the front). Code tints them for moonlight, candlelight and room light.

### 1d. `matchbox.png` 800 × 600 (transparent)

- A small, open matchbox lying on the table, at the same 30° angle: a plain kraft-paper box, the tray slid half open with a few matches showing. **A brown striker strip runs along its long side**, clearly visible. No printing.
- Moonlit from behind, like the plate.

### 1e. `hand-match.png` 1400 × 1600 (transparent)

- The recipient's right hand coming in from the **bottom right**, holding a **single wooden matchstick** pinched between thumb and index finger, the match pointing up and slightly left. The **match head is unlit** (red-brown); the flame is code.
- A plain, soft knit sleeve (oatmeal or muted grey) at the wrist, leaving the canvas through the bottom edge.
- Paint it **neutrally lit** (soft, even). Code darkens it in the night and warms it with the flame.

### Report back — `wish/anchors.md`
- `kitchen-*` (wide and tall): the cake-top ellipse (centre x and y, half-width, half-height), the matchbox spot (centre), and the window's moon position.
- `candles.png`: the wick tip of cell 1 (should be the same in every cell).
- `matchbox.png`: the striker strip as a line (start x and y, end x and y).
- `hand-match.png`: the tip of the match head.

---

## 2. The Surprise — `public/openings/surprise/`

**Palette.** Dark: blue-black shadow `#121423`, streetlight teal `#3D5D6B` through
blinds. Lit: bright and playful — coral `#FF6F61`, sunflower `#FFC845`, aqua
`#4CC9C0`, lilac `#A88BEB`, bubblegum `#FF8FB8` on a warm cream room `#FBF1E2`.

**The moment (done in code).**
1. It's dark. They're standing just inside the doorway of a living room. Streetlight slips through the blinds.
2. Their hand appears on the wall beside them. They **drag it along the wall to find the light switch**, then flick it.
3. **The lights come on all at once** (crossfade to the lit plate). Hands holding party poppers burst in from both sides of the frame and fire confetti across the room.
4. A string of bunting hangs slack across the far wall. They **pull it down**, and the flags flip over one by one to spell HAPPY BIRTHDAY {NAME}. An envelope hangs from the last flag.

**Camera.** Standing, at eye level, looking into the room from the doorway. The
light switch is on the wall right next to us.

### 2a. `room-dark-wide.png` 2400 × 1350 and `room-dark-tall.png` 1350 × 2400 (opaque)

- **Near:** a strip of the doorway wall, close to the camera.
  - wide: along the **left 18%** of the frame.
  - tall: along the **left 22%**, running the full height.
  - The light switch is in this strip at about chest height, as a plain switch plate. **The switch is painted in the plates**, and its toggle is a sprite (2c).
- **The room:** a cosy living room, with a sofa, rug, coffee table, shelves, a window with blinds and a lamp. It's dark: only the shapes, picked out by streetlight stripes through the blinds.
- **⚠ The far wall:** keep a **wide band of plain wall** across the upper back of the room (wide: from 25% to 85% across, 12% to 34% down; tall: from 25% to 92% across, 14% to 30% down). Put **a small hook or nail at each end of that band** (its two ends are the bunting's attachment points). Nothing else goes there.
- **⚠ The middle of the room:** keep an open area in front of the sofa clear, because confetti falls there and the bunting hangs into it.

### 2b. `room-lit-wide.png` and `room-lit-tall.png` (opaque, same sizes)

- **Exactly the same frame as 2a**, with the lights on and the room decorated for a surprise party: clusters of balloons in the corners and tied to the sofa, paper streamers draped from the ceiling, a table with a cake and wrapped gifts to one side, paper party hats on the coffee table, maybe a disco-ball glint.
- **Still no bunting** (the bunting is code), and the band and its two hooks stay clear.
- Bright, saturated, joyful, but still painterly. Warm overhead light.

### 2c. `switch.png` 400 × 300 (transparent, 2 cells of 200 × 300)

- The toggle of a plain wall switch, seen straight on: cell 1 is **down (off)**, cell 2 is **up (on)**. Just the rocker or toggle and its small plate, so it can sit on the switch plate painted in 2a and 2b.
- Neutral lighting. Code shades it for the dark and lit room.

### 2d. `hand-wall.png` 1400 × 1600 (transparent)

- The recipient's right hand **flat against a wall**, fingers spread a little, feeling for the switch in the dark. We see the back of the hand. The wrist and a plain sleeve leave the canvas through the bottom edge.
- Neutral lighting (code darkens it).

### 2e. `popper-left.png` and `popper-right.png` 1600 × 1400 each (transparent)

- **Left:** a forearm and hand entering from the **left edge**, holding a cone-shaped party popper (shiny foil in a fun pattern, no printing) that points up and into the room. The other hand's fingers tug its string. Only arms and hands, with bright party sleeves (a striped tee, a denim jacket cuff).
- **Right:** the same idea mirrored, a **different person** (a different sleeve and popper colour), entering from the **right edge**.
- Lit by the warm room light.
- The burst, streamers and confetti are code.

### 2f. `flags.png` 2160 × 480 (transparent sprite sheet, 6 cells of 360 × 480)

- Six **blank** fabric pennant flags (pointing down), one per cell: gingham, polka dot, a solid coral, stripes, a small floral print and a solid sunflower yellow. Each has **a folded hem along its top edge** for the string to run through.
- **Every cell:** the hem is at the same height (top 40 px) and the same width, the flag centred. Keep the middle of each flag **plain enough to read one large white or dark letter** (code writes it).
- Soft, even lighting.

### Report back — `surprise/anchors.md`
- `room-*` (wide and tall): the switch plate's centre and size, the two bunting hooks, and the floor area in front of the sofa (a rectangle).
- `switch.png`: where the toggle's centre is in each cell.
- `hand-wall.png`: the fingertips' centre (what touches the switch).
- `popper-*.png`: the popper's mouth (where the confetti comes out) and its direction (an angle).

---

## 3. Balloon Release — `public/openings/balloons/`

**Palette.** Golden hour: honey sky `#F7C873` fading to apricot `#F29E6B` near
the horizon and soft blue `#9CC3DA` at the top, warm grass `#9AAE5A` and
`#6E7F3A`, weathered wood `#8A6A4A`. The balloons are given below.

**The moment (done in code).**
1. A hilltop at golden hour. A bunch of balloons is tied to an old fence post; they bob and tug in the breeze.
2. The recipient **unties them one at a time** (tap or flick up a string). Each balloon rises with a paper tag carrying **one word of the sender's wish**, and the words settle in a line across the sky until the whole wish is there.
3. The last balloon is too heavy to rise: it carries an envelope. It drifts **down** into two cupped hands, and the letter opens.

**Camera.** Standing on the hill, looking a little up. The **sky is the main
stage**: words gather there.

### 3a. `hill-wide.png` 2400 × 1350 and `hill-tall.png` 1350 × 2400 (opaque)

- **The post:** a weathered wooden fence post with a stretch of old fence running off to one side, in the foreground.
  - wide: the post's top at about 32% across, 66% down.
  - tall: the post's top at about 38% across, 68% down.
  - **A plain spot near the post's top where strings tie on** (a worn groove). Code draws the strings and knot.
- **The hill:** long grass and wildflowers (in the scene's palette) rolling away to soft, distant hills. A low sun on the horizon to the right, with a warm haze.
- **⚠ The sky:** **the whole upper 55% must be clear, calm sky**: smooth gradient, at most a few soft, thin clouds. Words and balloons live here.
- **Light:** low sun from the right and behind, with warm rim light on the grass and post.

### 3b. `balloons.png` 3200 × 560 (transparent sprite sheet, 8 cells of 400 × 560)

- Eight latex balloons, one per cell, in these colours: coral `#FF7A6B`, peach `#FFB38A`, butter `#FFDB70`, sage `#A8C79A`, sky `#8EC5E8`, lilac `#B9A2E0`, blush `#F7A8C0` and cream `#FFF1DA`.
- A matte latex look with a soft sheen highlight and a little knot at the bottom. **No string** (code draws it). Slight differences in shape, as real balloons have.
- **Every cell:** the **knot is at the same point** (centred, 30 px above the bottom), and the balloons are about the same size (about 300 px wide).
- Lit by the low sun from the right and behind: warm rim light on the right edge, a glow through the latex.

### 3c. `tag.png` 600 × 280 (transparent)

- A small **blank kraft-paper luggage tag**, slightly curled, with a reinforced hole on the left and a short loop of twine through it. Code writes one word on it and hangs it on a balloon string.
- Soft, even, warm light.

### 3d. `hands-catch.png` 2000 × 1400 (transparent)

- **Two hands cupped together**, palms up, rising from the bottom edge as if catching something falling gently. Plain sleeves at the wrists, leaving the canvas through the bottom edge.
- Warm golden light from the right.

### Report back — `balloons/anchors.md`
- `hill-*` (wide and tall): the knot point on the post, the sun's centre, and the bottom of the clear sky (a y value).
- `balloons.png`: the knot point in cell 1 (should be the same in every cell).
- `tag.png`: the hole's centre, and the blank writing area (a rectangle).
- `hands-catch.png`: the centre of the cupped palms.

---

## 4. Dandelion — `public/openings/dandelion/`

**Palette.** Dusk: violet `#5B4A8B` at the top, through mauve `#A07AA8` to
peach `#F2B69A` near the horizon, meadow shadow `#2F3A3A`, cool grass
`#56705E`. The seeds catch the last light: warm white `#FFF6EC`.

**The moment (done in code).**
1. A meadow at dusk. A hand holds up a dandelion clock against the sky. Fireflies begin to glow.
2. They **blow** (the mic, or press and hold). The seeds lift off according to how hard they blow: a few on a gentle breath, the whole clock on a long one.
3. The seeds drift up and **gather into their name** in the sky.
4. One last seed floats back down carrying a tiny folded note, and the letter opens.

**Camera.** Lying back in the grass or kneeling, looking up past the dandelion
at the sky.

### 4a. `meadow-wide.png` 2400 × 1350 and `meadow-tall.png` 1350 × 2400 (opaque)

- **Sky:** the dusk gradient, with a few faint first stars near the top, and the soft rim of a tree line or rolling hills along the bottom.
- **The meadow:** tall grasses, seed heads and small wildflowers in soft focus along the bottom 25–30%, dark against the sky.
- **⚠ The sky:** keep **the upper 60% calm and clear**: the name forms there in seeds.
- **Leave no dandelion** in the plate (it is 4b).
- **Light:** the sun just set behind the horizon. A warm glow low in the sky, with the meadow in soft silhouette.

### 4b. `hand-stem.png` 1400 × 2400 (transparent)

- A hand coming up from the **bottom edge**, holding a dandelion stem lightly between thumb and fingers. The stem rises tall and slightly curved to the **bare seed head**: the small, domed, pale-green receptacle with no seeds on it. **The seeds are 4c.**
- Plain sleeve at the wrist, leaving the canvas through the bottom edge.
- Backlit by the dusk glow: warm rim light on the fingers and stem edges, the rest soft.

### 4c. `seeds.png` 1536 × 384 (transparent sprite sheet, 6 cells of 256 × 384)

- Six single dandelion **seeds** (pappus), one per cell, each slightly different: a thin stalk with the small brown seed at the bottom and a delicate white parachute of fine filaments at the top. Vary the parachute's tilt and spread a little.
- **Every cell:** the seed's bottom tip is at the same point (centred, 24 px above the bottom), and all six are the same overall length.
- Glowing faintly: warm white, as if lit through by the low sun. Fine and soft, but **don't let the filaments go thinner than about 2 px**, or they disappear when drawn small.

### Report back — `dandelion/anchors.md`
- `meadow-*` (wide and tall): the bottom of the clear sky (a y value), and the brightest point of the horizon glow.
- `hand-stem.png`: the centre and radius of the bare seed head.
- `seeds.png`: the seed's bottom tip in cell 1 (should be the same in every cell).

---

## 5. The birthday card (the letter) — `public/openings/birthday-card/`

After every scene the letter opens as a **real folded greeting card**. The
painted cover shows their name (in code), and it opens to the message inside.
The age shows as a gold foil number inside (code), and the wish is on a little tag.

### 5a. `card-cover.png` 1200 × 1680 (transparent)

- The **front of a portrait greeting card**, seen straight on, on thick watercolour card with a gently deckled edge.
- A painted border in the family style: a garland of tiny candles, wildflowers, a few balloons and confetti flecks, in a warm mix of the four palettes.
- **⚠ The centre must be blank** (about 70% of the width × 40% of the height, centred slightly above the middle), because code writes "Happy Birthday" and their name there.
- Soft, even light with a tiny shadow under the card edge.

### 5b. `card-inside.png` 2400 × 1680 (transparent)

- The **open card**: two cream pages side by side with a soft centre fold and its shadow, the same deckled edges and paper grain as 5a.
- **Completely blank** apart from one small painted candle in a bottom corner of the right page. The message, the age and the signature are code.

### 5c. `wish-tag.png` 800 × 340 (transparent)

- A small cream paper tag with a scalloped edge and a **painted lit birthday candle** at its left end, tied with a thin gold ribbon. The rest is blank: code writes the wish on it.

### 5d. `envelope.png` 1200 × 860 (transparent)

- A closed cream envelope seen from the back: the flap sealed with a **blank** red-gold wax seal (no letters), with a little sprig of dried flowers tucked under the seal.
- Neutral, even light. It is used in all four scenes at different sizes (against the cake plate, hanging from the bunting, tied to the last balloon and carried by the last seed), and code tints it for each scene's light.

### Report back — `birthday-card/anchors.md`
- `card-cover.png`: the blank centre area (a rectangle).
- `card-inside.png`: the centre-fold x, and each page's writing area (two rectangles).
- `wish-tag.png`: the blank writing area (a rectangle).
- `envelope.png`: the top-centre point (where strings and ribbons attach).

---

## Checklist

| Folder | Files |
|---|---|
| wish | `kitchen-dark-wide`, `kitchen-dark-tall`, `kitchen-lit-wide`, `kitchen-lit-tall`, `candles`, `matchbox`, `hand-match`, `anchors.md` |
| surprise | `room-dark-wide`, `room-dark-tall`, `room-lit-wide`, `room-lit-tall`, `switch`, `hand-wall`, `popper-left`, `popper-right`, `flags`, `anchors.md` |
| balloons | `hill-wide`, `hill-tall`, `balloons`, `tag`, `hands-catch`, `anchors.md` |
| dandelion | `meadow-wide`, `meadow-tall`, `hand-stem`, `seeds`, `anchors.md` |
| birthday-card | `card-cover`, `card-inside`, `wish-tag`, `envelope`, `anchors.md` |

That's **29 images** and five `anchors.md` files.
