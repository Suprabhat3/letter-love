# LetterLove — art briefs for the confession openings

Four full-screen "opening scenes" play before the recipient reads a confession
letter. Each one is a short interactive moment. These briefs ask for the
paintings behind and around that moment. All the interaction, text, particles,
rain, glow and motion are made in code.

| Scene | Style | Folder |
|---|---|---|
| 1. Across the Table | Loose watercolour (match `public/stationery/cafe.webp`, `note.webp`) | `public/openings/cafe/` |
| 2. The Drafts | Soft painterly night illustration (new, palette given below) | `public/openings/drafts/` |
| 3. The Last Train | Cinematic oil/gouache (match `public/openings/platform.webp`, `traveller.webp`) | `public/openings/train/` |
| 4. Jar of Butterflies | Soft painterly golden hour (new, palette given below) | `public/openings/butterflies/` |

**Each scene keeps its own style.** Don't make the four match each other. Each
file only has to match the other files of its own scene.

---

## Rules for every file

**Content**
- No text, letters, numbers, logos, brand marks or signatures anywhere. Every tag, note and screen is blank, because the code writes the recipient's name on them.
- People: **hands, sleeves and partial figures only**, so anyone can picture themselves. The one exception is the existing Last Train traveller.
- No recognisable landmarks (no Eiffel Tower, no famous buildings). The places should feel like anywhere.
- No lens flare, chromatic aberration, watermark or frame border.

**Screens are every shape.** The scenes run on phones held upright (about 9:19.5), tablets, laptops and ultrawide monitors. Most recipients open on a phone, so:
- **Every opaque background plate comes in two framings: landscape `-wide` (16:9) and portrait `-tall` (9:16).** Recompose the portrait version for portrait: move objects in and stack them vertically. Don't just crop the wide one. Both show the same place, light and objects.
- Code scales each plate to cover the screen with about 18% extra for camera drift. Keep important things out of the outer 8% of every edge.

**Sprites (transparent files)**
- PNG with real alpha. Clean anti-aliased edges, no white or dark halo, no matte fringe.
- Leave at least 4% empty padding on every side so nothing touches the edge of the canvas.
- Light each sprite the way its scene's plate lights it (direction and colour are given per scene).
- Glass must be **partially transparent**: real alpha through the glass, not a painted-on background.

**Delivery**
- PNG, sRGB, at the exact pixel sizes listed. Larger is fine only at the same ratio. We convert to WebP ourselves.
- Use the file names exactly as written. Put each scene's files in its folder.
- Each scene has a **"Report back"** list of pixel coordinates the code needs. Send them in a short text file named `anchors.md` in the scene's folder.

---

## 1. Across the Table — `public/openings/cafe/`

**Style.** Match `public/stationery/cafe.webp` and `note.webp`: loose
watercolour washes, visible paper grain, soft wet edges, a gentle pencil
underline in places. The palette is rain blue-grey outside, warm honey wood and
lamp light inside, with blush and lilac accents from the hydrangeas.

**The moment (done in code).** A rainy afternoon at a small café table.
1. The sender's hand reaches across and slides a tiny, tightly folded note **under the recipient's cup**, then pulls away.
2. The recipient **drags the cup aside** and finds the note, folded three times into a small square with "For {name}" on the outside.
3. They **drag a corner to unfold it, three times**. Each fold opens to show a crossed-out first attempt ("hey so", "I don't know how to"…), which the code writes in handwriting.
4. The last fold opens the sheet flat, and it becomes the letter.

Rain running down the glass, cup steam, the folding and unfolding, and all the
handwriting happen in code. The art supplies the place, the hand, the cup and
the paper.

**Camera.** The recipient is seated, looking across the table at a slight
downward angle (about 35°). The far side of the table and the window are at
the top of the frame, and the near edge of the table is at the bottom.

### 1a. `cafe-wide.png` 2400 × 1350 and `cafe-tall.png` 1350 × 2400 (opaque)

- **Back:** a big café window streaked with rain. Outside, a blurred, generic wet street with soft hydrangeas and a lamp or two. Cool blue-grey light.
- **Across the table:** the sender's side. A chair with a cream cable-knit cardigan or scarf hanging on it (the knit already seen in `cafe.webp`) and the sender's cup (half-drunk latte) toward the far left. The sender is out of frame above, so we only see their things.
- **Near side:** a spoon, a sugar packet with no text, and a few loose hydrangea petals near the bottom edge. **Don't paint the recipient's cup.** It is a separate sprite (1c) because it gets dragged.
- **Light:** cool window light from behind, plus a warm pendant lamp off-frame top-right casting a honey pool on the table.
- **⚠ The play area:** an **empty, plain stretch of table** where the cup stands, the note is uncovered, and the sheet unfolds to about four times its folded size. Put no props, no strong grain knots and no bright reflections there.
  - wide: centred at 50% across, 62% down; 46% of the width × 56% of the height.
  - tall: centred at 50% across, 58% down; 84% of the width × 44% of the height.
- **The slide path:** between the far edge of the table (top centre) and the play area, keep a clear lane about a quarter of the play area wide, because the hand and note travel along it.

### 1b. `hand.png` 1400 × 1400 (transparent)

- The sender's right hand reaching in from the top of the frame, palm down, with two fingertips pressing on an imaginary tiny note as if pushing it forward across the table. Show the sleeve to the wrist and a little forearm (the same cream cable knit), leaving the canvas through the top edge.
- Paint it at the same 35° downward angle as the plate. It is lit by the same window light from behind and lamp from the top-right.
- **Don't paint the note.** Code places the note under the fingertips.
- A soft contact shadow under the fingertips only.

### 1c. `cup.png` 1000 × 900 (transparent)

- The recipient's cup and saucer, seen at the same 35° downward angle: a cream ceramic cup, half-full of milky coffee with a faint latte-art heart, and a spoon resting on the saucer.
- The saucer's underside must be clean and fully opaque. The code draws its shadow and slides it across the table, and the folded note hides underneath it.
- Lit from behind (window) and from the top-right (lamp), with a warm glint on the rim.

### 1d. `sheet-inside.png` and `sheet-outside.png` 1200 × 1600 each (transparent)

The note is **one flat sheet of paper**, painted as its two faces. The code
folds and unfolds it along its creases, so the crease lines must be **exactly**
where listed:

| Crease | Where | Fold |
|---|---|---|
| A | horizontal, y = 800 (50%) | first fold (top over bottom) |
| B | vertical, x = 600 (50%) | second fold |
| C | horizontal, y = 400 and y = 1200 (25%, 75%) | third fold |

- **`sheet-inside.png`:** the inside face, which the letter is written on. Graph paper like `note.webp` (pale blue grid on warm cream), soft and slightly crumpled. Show the creases as gentle valley lines with soft shading along them. Add a faint coffee-ring stain near one corner. **No writing or marks of any kind**, because the code writes all the crossed-out drafts and the letter.
- **`sheet-outside.png`:** the back face, **horizontally mirrored** so the creases line up when the sheet is turned. The same paper, with creases as ridge lines. The **top-right panel (x 600–1200, y 0–400)** is the face you see when it is fully folded, so make it a little more worn and handled, with blank space for "For {name}". A tiny blue-ballpoint heart doodle in one corner of that panel is fine.
- The sheet's outline is a clean rectangle with softly worn corners. Seen flat and straight-on (code adds the perspective). Lit from the top-right.

### Report back — `cafe/anchors.md`
- `hand.png`: the pixel point where the fingertips touch the note.
- `cup.png`: the centre of the saucer's bottom (where it rests on the table) and the saucer's width.
- Both plates: the play-area centre as painted, in pixels.
- Confirm the crease positions in `sheet-*` match the table.

---

## 2. The Drafts — `public/openings/drafts/`

**Style (new).** A soft painterly digital illustration with gentle brush
texture and fine film grain. It should feel like a quiet lo-fi night: rich,
cosy and a little dreamy, not photoreal and not flat vector.

**Palette** (from the current scene):
- walls `#0A0C24` → `#131540` → `#22163A`;
- night sky in the window `#141C4F` → `#2B2A63`;
- duvet `#3A2A5E` → `#1D1533`, pillow `#E8DCF0`;
- fairy-light bulbs `#FFD08A`, `#FF9FC0`, `#FFF1C9`, `#FFB38A`;
- moon `#FFF6DC`;
- the phone's pink `#FF5C8F` appears only as light the phone casts, never as painted objects.

The darkest value is deep indigo, never pure black.

**The moment (done in code).** It's 2 a.m. The sender is lying in bed holding
their phone and typing a message to the recipient, then deleting it, again and
again. The recipient taps to give them courage, and the message gets sent.
The phone and its chat UI are drawn live in code, in the centre of the screen.
The code adds the screen glow, hearts and sparkles.

**Camera.** The sender's own view: lying on their side or back in bed, holding
the phone up in front of their face. Past the phone we see the room.

### 2a. `room-wide.png` 2400 × 1350 and `room-tall.png` 1350 × 2400 (opaque)

- The bedroom at night: a window with sheer curtains, a crescent moon and a few distant city lights; a string of warm fairy lights swagged across the wall; a shelf or corkboard with a few blank polaroids pinned on; a plush toy; a tangle of duvet across the bottom 18%.
- **⚠ The phone zone is calm.** The phone covers the centre of the screen, so keep that area low in detail and quietly lit, with no faces of objects peeking out around it:
  - wide: 36%–64% across, 12%–90% down;
  - tall: 10%–90% across, 14%–86% down.
- Put the interesting things around the phone zone. In the wide plate, the window and moon go left of it and the fairy lights and shelf right. In the tall plate, the window and moon go above it and the duvet and plush below.
- **Light:** almost dark. Cool moonlight from the window, warm small pools from each fairy bulb, and a soft cool-white glow in the phone zone as if a screen is lighting the duvet and the near wall.

### 2b. `room-after-wide.png` and `room-after-tall.png` (opaque, same sizes)

- **Pixel-for-pixel the same picture** as 2a, so the code can crossfade between them. This is the moment after "send":
  - the fairy lights are brighter and warmer, with soft bloom;
  - a blush-pink wash of phone light spills across the duvet and the near wall;
  - the moon is a touch brighter.
- Nothing may move, appear or disappear. Only the light changes.

### 2c. `hands-back.png` and `hands-front.png` 2000 × 2800 each (transparent)

Two hands holding a phone upright in front of the viewer. **Don't paint the
phone.** Code draws it, so its area must be **fully transparent**:
- **The phone hole:** a rounded rectangle at x 600–1400, y 420–2060 (800 × 1640 px), corner radius 88 px. Keep exactly these numbers.
- **`hands-back.png`:** everything behind the phone. The palms and fingers wrap around the sides, with fingertips curling round the left and right edges of the phone hole (they may touch its edge but not cross into it). The wrists and the cuffs of an oversized lavender hoodie go out through the bottom edge of the canvas.
- **`hands-front.png`:** only the two thumbs, resting on the left and right sides of the phone at about 60% of its height. **Each thumb may cross at most 30 px into the phone hole.** The keyboard and chat sit there, so the screen must stay clear.
- **Light:** lit from the front by the phone screen, cool white with a hint of pink on the fingertips and thumbs, falling off to deep indigo shadow toward the wrists. A faint warm fairy-light rim on the outer edges.
- Hands should be neutral and relatable, with nothing that marks age or gender strongly. Short, clean nails.

### Report back — `drafts/anchors.md`
- Confirm the phone hole is exactly where specified (or give the real rectangle).
- `room-*`: the window rectangle and the moon's centre (code adds a gentle twinkle and drift).

---

## 3. The Last Train — `public/openings/train/`

**Style.** Match `public/openings/platform.webp`, `traveller.webp` and
`searching.webp` exactly: cinematic oil and gouache brushwork, rich warm lamp
light against cool rainy dusk, and the same brush scale.

**The moment (done in code).** The recipient sits in an old train carriage,
looking out of a rain-misted window at the platform.
1. They wipe the mist with their finger.
2. The traveller on the platform notices them.
3. They drag a brass latch to slide the window open.
4. The traveller hands up a folded note, and they hold it.
5. The train pulls out, and the platform slides away to the left.

Mist, rain streaks, the wipe, the note and the movement happen in code.

**Today the inside of the carriage is a few flat rectangles. Section 3a replaces them, and it matters most.**

### 3a. `carriage-wide.png` 2400 × 1350 and `carriage-tall.png` 1350 × 2400 (transparent foreground)

The inside of an old wooden carriage, painted around **one big window**. The
platform painting shows through the window.
- **⚠ The window opening is fully transparent (alpha 0)** with crisp edges. Don't paint the glass: code paints the mist and rain.
  - wide: x 6%–94%, y 5%–73%;
  - tall: x 7%–93%, y 8%–70%.
- **The fixed frame:** varnished dark-oak window frame with brass corner fittings and a thin brass rail along the bottom of the window.
- **The sill** directly under the opening: a wooden ledge with a worn, polished front edge. A paper ticket stub with no text and a closed umbrella lean against it.
- **Below the sill:** the carriage wall in carved wood panels, and the top edge of a small fold-down table. Deep warm shadow toward the bottom.
- **Sides** (wide: outer 6%; tall: outer 7%): a tied-back velvet curtain in deep wine red on the left, and wood panelling with a brass coat hook on the right. Leave the tall-plate sides more minimal.
- **Light:** a warm carriage lamp from above-left, giving honey highlights on the brass and wood. Cool blue-grey rainlight from the window catches the sill edge.

### 3b. `sash.png` 2400 × 1100 (transparent)

The sliding glass pane that the latch opens. It slides to the right.
- A thin varnished-oak sash frame the same width as the window opening. Its **left vertical stile is thicker** (about 3% of the width) because that is the edge you see sliding.
- The glass area is fully transparent, because code paints the mist on it.
- The same light as 3a.

### 3c. `latch.png` 600 × 220 and `latch-rail.png` 1000 × 120 (transparent)

- **Rail:** a horizontal brass slot plate, slightly worn, with two screw heads.
- **Latch:** a chunky brass thumb-grip that slides along the rail, with a grippable ridged top. Polished highlights from the top-left, aged patina in the recesses.
- Code makes the latch glow and pulse when it's the next thing to touch, so paint it unlit.

### 3d. `platform-long.png` 4800 × 872 (opaque)

When the train departs, the platform slides **1.2 screen-widths to the left**,
which reveals what is to the right of `platform.webp`. Today the code shows a
mirror image there, which looks wrong.
- **The left 1550 px must be `platform.webp` itself** (outpaint from it, keeping it unchanged).
- Continue the platform to the right: two or three more iron pillars and lanterns, a station clock with no numbers, a luggage cart, then **the end of the platform** sloping down to the tracks and open misty countryside under the same dusk sky.
- The same light and rain-wet reflections all along.

### 3e. Optional: `traveller-wave.png` (transparent, same size and scale as `traveller.webp`)

- The same traveller, same clothes and same light, **waving goodbye**, a little smaller as if a step back, with a soft wistful smile. The empty hand that held the note is raised.
- It is used during the departure. Only paint this if you can keep the character exactly consistent with `traveller.webp`.

### Report back — `train/anchors.md`
- `carriage-*`: the exact window-opening rectangle in pixels, and the y of the sill's top edge.
- `latch-rail.png`: the start and end x of the slot the latch travels in.
- `platform-long.png`: confirm the left 1550 px matches `platform.webp`.

---

## 4. Jar of Butterflies — `public/openings/butterflies/`

**Style (new).** A soft painterly golden-hour illustration: warm glowing
light, gentle brush texture, slightly dreamy, with clear readable shapes.
Romantic and luminous, not photoreal.

**Palette** (from the current scene):
- sky top to horizon `#2E2F78` → `#7B4F9E` → `#E07A9A` → `#FFB27A` → `#FFD98F`;
- hills back to front `#B4789F`, `#8A5A8F`, `#5F3F70`;
- meadow `#C98A55` → `#8A6A3F` → `#3B3322`;
- the sun `#FFF4D6` with `#FFB35C` haze;
- wildflowers `#FFD1E1`, `#FFF2C2`, `#D8C2FF`, `#FFB08A`.

**The moment (done in code).** At sunset in a meadow, a glass jar sits on a
tree stump with a ribbon and a tag reading "for {name}". It's full of
butterflies: every one the recipient ever gave the sender. The recipient taps
to twist the lid, three times, and it pops off. The butterflies pour out, wheel
around the meadow and settle in the sky in the shape of the recipient's name.
The butterflies, fireflies, sparkles, lid motion and name all happen in code.

### 4a. `meadow-wide.png` 2400 × 1350 and `meadow-tall.png` 1350 × 2400 (opaque)

- Golden-hour meadow. The sun sits low, just above the horizon, on the right (wide: about 72% across; tall: about 70% across, at the horizon). Three layers of lavender hills, tall warm grass and scattered wildflowers.
- **A tree stump in the foreground, centred**, with a flat, cut, ring-patterned top that the jar stands on. Moss, and a few small flowers at its foot.
  - wide: the centre of the stump top at 50% across, 70% down; top width 15% of the image.
  - tall: the centre of the stump top at 50% across, 66% down; top width 34% of the image.
- **⚠ The name sky:** the butterflies spell the name across the sky. Keep that area soft and calm, with only a few thin clouds and no birds, branches or strong shapes:
  - wide: 8%–92% across, 10%–42% down;
  - tall: 6%–94% across, 12%–38% down.
- **Light:** warm backlight from the sun, gold rim light on every grass blade and the stump's right edge, long soft shadows toward the viewer and left.
- **Keep the space above the stump top empty** (wide 20% of the height; tall 18%), because the jar stands there.

### 4b. The jar, in three layers

Butterflies are drawn **inside** the jar, between its back and front glass.
So the jar is split into layers drawn in this order: back glass, then the
butterflies, then front glass, then the lid. All three jar files are
**900 × 1300 px, and line up pixel-for-pixel** when stacked.

- **`jar-back.png`:** the inside back wall of an old-fashioned glass storage jar (round shoulders, short neck, thick base) with a faint warm tint and sun-coloured refraction. Mostly transparent (around 15–30% alpha), with the base and the back curve of the glass a little stronger.
- **`jar-front.png`:** the front glass, also mostly transparent (around 10–20% alpha), with:
  - crisp specular highlights on the left curve (the sky);
  - a warm sun glint on the right edge;
  - a thick-glass base with refraction;
  - **a pink satin ribbon** (`#FF6F9C` → `#E0467A`) tied in a bow around the neck;
  - **a blank kraft paper tag** hanging from the bow on twine, turned slightly toward the viewer. The code writes the name on it, so leave it completely blank.
  - No embossing, letters or brand on the glass.
- **`jar-lid.png`** 600 × 300: a gold screw-top lid (`#F2D48A` highlights, `#8A6A2A` shadows), slightly domed, with fine ridges around its edge. Seen at the same slight top-down angle. Code twists it with a small rotation and then flips it away.
- **Inside the jar is empty.** Paint no butterflies in the jar files.

### 4c. `butterflies.png` 768 × 1536 (transparent sprite sheet)

- Six kinds, one per row, top to bottom. Each pair is wing base → wing edge:

  | Row | Colours |
  |---|---|
  | 1. Rose | `#FFC2DA` → `#FF5D93` |
  | 2. Honey | `#FFE08A` → `#FF9A3D` |
  | 3. Lilac | `#DCC6FF` → `#8B5CF6` |
  | 4. Sky | `#BFEEFF` → `#3F9BE0` |
  | 5. Coral | `#FFC4B8` → `#FF6F61` |
  | 6. Butter | `#FFF3C4` → `#FFC23D` |

- Three frames per row in 256 × 256 cells, left to right:
  1. **wings fully open**, seen straight from above;
  2. **wings half raised**: the same butterfly, narrower;
  3. **wings almost closed**: a thin silhouette seen from above.
- **Every frame:** head pointing up, body centred exactly in its cell, and the body the same length and position in all three frames, so swapping frames looks like flapping.
- They are shown small (about 30–60 px across), so give them **strong silhouettes, bold wing edges and a dark plum body** (`#3A2030`), with only a few large wing markings. Fine detail would be lost. Add a soft inner glow on the wings, as if the sun shines through them.

### Report back — `butterflies/anchors.md`
- `meadow-*`: the stump-top ellipse (centre x and y, half-width, half-height) and the sun's centre.
- The jar layers: the opening of the neck (where the lid sits, centre and width), the inner glass area (x0, y0, x1, y1), the tag's blank rectangle and its tilt angle, and the centre of the jar's base.
- `jar-lid.png`: the lid's centre point (what it turns around).

---

## Checklist

| Scene | Files |
|---|---|
| cafe | `cafe-wide`, `cafe-tall`, `hand`, `cup`, `sheet-inside`, `sheet-outside`, `anchors.md` |
| drafts | `room-wide`, `room-tall`, `room-after-wide`, `room-after-tall`, `hands-back`, `hands-front`, `anchors.md` |
| train | `carriage-wide`, `carriage-tall`, `sash`, `latch`, `latch-rail`, `platform-long`, (optional `traveller-wave`), `anchors.md` |
| butterflies | `meadow-wide`, `meadow-tall`, `jar-back`, `jar-front`, `jar-lid`, `butterflies`, `anchors.md` |
