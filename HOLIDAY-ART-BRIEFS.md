# LetterLove: art and music briefs for Christmas and New Year

Two scenes the recipient plays for about a minute before reading the letter.

| Scene | Art folder | Music folder |
|---|---|---|
| Christmas: **The Whole City** | `public/openings/city/` | `public/music/christmas/` |
| New Year: **From Where I Stood** | `public/openings/rooftop/` | `public/music/new-year/` |

**Order of work.** Christmas comes first. Send files in the batches at the end
of this page; the scene can be built from batch 1 while the rest is being made.

---

## Rules for every image

- **No text anywhere:** no letters, numbers, logos or signatures. Signs, number plates and screens are blank, because the code writes on them.
- **No watermark, border, lens flare or photographic look.**
- **Transparent files:** PNG with real alpha and clean edges. No white or dark halo, no checkerboard, no painted ground shadow. Leave 4% empty on every side.
- **Backgrounds** come in two framings, `-wide` (16:9) and `-tall` (9:16). Recompose the tall one for a phone; don't crop the wide one. Nothing important in the outer 10%, because the camera moves.
- PNG, sRGB, at the size listed or larger in the same ratio. We make the WebP versions.
- Use the file names exactly as written.
- **Style:** the same world as `bridge-sky.webp` and `bridge-island.webp`: rich hand-painted storybook gouache, deep indigo and violet nights, warm honey-gold light.

**Using an image generator:** paste the scene's **Style prompt**, then the
file's own prompt after it. Make one scene's files in one session, giving it
the first good result as a reference, so they match.

---

# 1. Christmas: The Whole City

**The story.** It never snows in this city. Tonight it does, and the power is
out. An auto-rickshaw carries a star, drawn by the sender, through the dark
streets. The recipient steers. Everything they pass lights up, and the signs
along the way say things the sender wrote. At the end the camera rises, and the
streets they lit turn out to be one enormous Christmas tree.

**Made in code:** the streets, the star, the snowfall, headlights, string
lights, all sign text, the name on the number plate, and the zoom out.

**The city should feel like** a warm, lived-in Indian neighbourhood: balconies,
rooftop water tanks, shutters, potted plants. Not a European village, and no
famous buildings.

### Style prompt

> Original game sprite in rich hand-painted storybook gouache with visible brush texture, warm and charming, like a frame from a hand-painted animated film. Isometric view from above, classic 2:1 isometric angle, no perspective distortion, vertical lines perfectly vertical. Night: cool blue-violet moonlight from the upper left, deep indigo shadows, never pure black. A light dusting of fresh snow on every upward-facing surface. Completely blank: no text, letters, numbers or logos anywhere. One isolated object on a real transparent background, no ground, no street, no cast shadow, no border.

### Rules for the buildings

- **All drawn from the same angle.** We see two walls: one facing lower-left, one facing lower-right. The base is a square, so it appears as a diamond twice as wide as it is tall.
- **The lowest corner of the base sits at the bottom centre** of the image, 4% up from the edge.
- **Lights are on**, and warm yellow is used **only for light**: windows, lamps and signs. We make the "power cut" version ourselves by finding the warm yellow and switching it off, so a yellow wall or door would go dark too. Paint walls in teal, brick, rose, sage, lilac or dusty blue.

### 1a. The rickshaw: `auto.png`, 1200 × 1200

> A small Indian three-wheeled auto-rickshaw driving away from us toward the upper right, seen from behind and above, so we see its back and its right side. Glossy green body with a cream canvas roof, a flat empty luggage rack on top of the roof, two small round red tail lights, one completely blank white number plate in the middle of the back. A marigold garland along the back edge of the roof. No driver visible.

The star is tied to the rack in code, so the rack must be empty. The code flips
this image for streets that go up to the left.

### 1b. Four buildings with signs, 1200 × 1600 each

Each has **one large, flat, blank sign**. It must be a clean, unobstructed
parallelogram lying flat on its wall, because the sender's words go there. Nothing may overlap it.

- **`cinema.png`**
  > An old single-screen neighbourhood cinema, brick red and teal, three storeys. The wall facing lower-right carries a huge blank cream-white marquee panel, framed by a row of small warm light bulbs, filling most of the wall's width. Glowing ticket window and doors below it.
- **`bakery.png`**
  > A cosy two-storey corner bakery, rose pink with sage shutters. On the wall facing lower-left, a large shop window glowing warmly with cakes and bread, and above it a wide blank cream signboard running nearly the full width of the wall. A balcony with potted plants upstairs.
- **`bus-stop.png`**
  > A small city bus shelter with a curved roof and a bench, standing alone. Its back wall, facing lower-right, is one large blank illuminated white poster panel. A thermos flask and a folded blanket left on the bench.
- **`billboard.png`**
  > A four-storey apartment building in dusty blue with small balconies, laundry lines and a round water tank on the roof. Standing on the roof on a simple steel frame, one very large blank white billboard facing lower-right, lit from below by three small lamps.

### 1c. Homes, 1200 × 1600 each

These are repeated hundreds of times to fill the city, so keep the outlines
simple and give each a different height and colour. No signs.

- **`home-a.png`**
  > A narrow three-storey city house in sage green with small balconies, a flat roof with a black water tank, and warm windows on both walls.
- **`home-b.png`**
  > A wide low two-storey house in brick rose with a flat terrace, potted plants along the parapet, a wooden door and warm windows on both walls.
- **`home-c.png`**
  > A tall five-storey apartment block in muted lilac with rows of small balconies and many small warm windows on both walls, a stair room and a dish antenna on the flat roof.
- **`home-d.png`**
  > A two-storey corner house in deep teal with arched windows glowing warmly on both walls, a sloping tiled roof and a tiny attic window.
- **`home-e.png`**
  > A three-storey house in dusty blue over a closed ground-floor shop with a plain rolled-down shutter, warm windows on both upper walls, a kite caught on the rooftop railing.

### 1d. The top of the tree: `tower.png`, 1200 × 1800

> A slender old stone clock tower, four storeys, standing alone, with a small open belfry at the top, a pointed roof ending in a plain bare finial, and warm light in its narrow windows. The clock face is a plain glowing disc with no numbers and no hands.

The star lands on the finial, so its tip must be clear and centred.

### 1e. Small things

- **`chai-stall.png`**, 1000 × 1000. Where the drive begins.
  > A tiny roadside tea stall: a wooden cart with a striped cloth awning, a steaming kettle, a tray of small glasses, one glowing lantern and two low stools.
- **`tree.png`**, 800 × 1000
  > A single round leafy street tree with a slim trunk, its canopy covered in a thick cap of fresh snow.
- **`lamp.png`**, 400 × 1000
  > A single old-fashioned cast-iron street lamp with one glowing warm glass lantern.
- **`dog.png`**, 600 × 500
  > A sleepy street dog curled up in a red knitted sweater, one ear raised, a little snow on its back.
- **`family.png`**, 800 × 800
  > A small family of four seen from above, grandmother, father and two children, bundled in shawls and woollen caps, arms raised, catching their first ever snowflakes. Small simple faces full of wonder.

### 1f. `snow.png`, 1024 × 1024, opaque

> Seamless repeating texture seen straight from above: smooth fresh snow at night in soft blue-violet, very low contrast, faint gentle brush strokes, no footprints, no objects.

This one ignores the "isolated object" part of the style prompt. All four edges
must tile.

### Report back: `city/anchors.md`

In pixels from the top-left of each file:

- every building: the **bottom, left and right corners of its base**;
- `cinema`, `bakery`, `bus-stop`, `billboard`: the **four corners of the blank sign**, clockwise from top-left;
- `auto`: the four corners of the number plate, the centre of the roof rack, and the point midway between the wheels on the ground;
- `tower`: the tip of the finial.

---

# 2. New Year: From Where I Stood

**The story.** A rooftop party counts down to midnight. At zero, the mirror ball
bursts and **time stops**. Mirror tiles, a spilling drink and a leaping cat hang
in the air. The recipient drags to move around the frozen moment. The tiles look
like junk, until from one exact spot they line up into a photo the sender chose.
It happens three times. Then time starts again, the ball puts itself back
together, and the new year begins.

**Made in code:** the mirror ball and its tiles, the photos and words on them,
confetti, liquid sparkles, fireworks, light beams, and all camera movement.

**How it moves:** the scene is a stack of flat layers at different distances, so
each layer must be a complete cut-out on its own.

### Style prompt

> Rich hand-painted storybook gouache with visible brush texture, like a frame from a hand-painted animated film. New Year's Eve on a city apartment rooftop at midnight. Eye level, straight on. Deep indigo and violet night, warm honey-gold party light coming from above the centre, cool blue rim light on the outer edges, never pure black. No text, letters, numbers or logos, no fireworks, no confetti, no mirror ball, no border.

### 2a. The city behind: `skyline-wide.png` 2880 × 1620, `skyline-tall.png` 1620 × 2880 (opaque)

> Opaque full-frame background. View from a high rooftop over a sleeping city of small apartment blocks with tiny warm windows, confined to the bottom 30% of the frame and softly out of focus. Above it a huge, calm, empty indigo-to-violet sky with a few faint stars and a thin warm glow at the horizon.

**⚠ The upper 60% must be almost empty.** The photos form there.

### 2b. The rooftop: `terrace-wide.png` 2880 × 1620, `terrace-tall.png` 1620 × 2880 (transparent)

> Real transparent background. Only the near part of the rooftop: a plain floor across the full width and a low brick parapet behind it, filling the bottom 28% of the frame. A slim wooden pole at the far left and far right edges, with one string of small warm bulbs hanging between their tops along the very top of the frame. A low table with snacks and a speaker near the right pole. No people. Everything between the string of bulbs and the parapet is fully transparent.

### 2c. The guests, 1400 × 1800 each (transparent)

Everyone is seen **from behind or turned away**, so they could be anyone's
family. They are frozen mid-movement, which should look a little funny.

- **`friends-left.png`**
  > Isolated group on a real transparent background, full figures. Three party guests seen from behind, looking up toward the upper right, frozen mid-cheer: a grandmother in a sari and paper party hat with both arms up, a young man caught mid-jump with both feet off the ground, a little girl on tiptoe pointing up.
- **`friends-right.png`**
  > Isolated group on a real transparent background, full figures. Three party guests seen from behind, looking up toward the upper left, frozen mid-celebration: a father with a small child on his shoulders, and a young woman spinning with her long scarf and hair frozen mid-swirl.

### 2d. Things caught in mid-air, 1000 × 1000 each (transparent)

- **`cat.png`**
  > One isolated ginger cat in mid-leap, seen from the side, legs stretched out, eyes huge, a tiny party hat slipping off its head. Real transparent background.
- **`glass.png`**
  > One isolated tumbler tipped in mid-air with orange juice arcing out of it in a frozen, sculptural splash and separate hanging droplets. Real transparent background.
- **`cake.png`**
  > One isolated slice of chocolate cake that has just left its small plate, both tilted and floating in mid-air, crumbs hanging around them. Real transparent background.
- **`popper.png`**
  > One isolated party popper just fired, floating in mid-air at an angle, with curled paper streamers frozen halfway out of its mouth. Real transparent background.
- **`sleeper.png`**
  > One isolated uncle fast asleep in a plastic garden chair through all of it, chin on chest, blanket over his knees, party hat over his eyes. Seen from the front at eye level. Real transparent background.

### Report back: `rooftop/anchors.md`

- `skyline-*`: the y where the rooftops begin (the bottom of the clear sky).
- `terrace-*`: the y of the parapet's top edge, and the y of the floor's back edge.
- `friends-*` and `sleeper`: the y where the feet or chair legs touch the floor.

---

# 3. Music

The rules in `BIRTHDAY-MUSIC-BRIEFS.md` apply (licence, no Content ID,
instrumental, −16 LUFS, seamless loops, reveals starting at exactly 0.00 s, WAV or
FLAC, and a `LICENCES.md` in each folder). `-bed` tracks loop while the
recipient plays; the others play once.

| File | Length | What it is |
|---|---|---|
| `christmas/city-bed` | 32–48 s loop | A small, curious night-time tune for the drive: celesta, pizzicato strings, soft brushes, about 96 BPM in 3/4. It hides **fragments of "O Christmas Tree"** (traditional, public domain) and never plays the whole tune. That's the clue. |
| `christmas/city-rise` | 30–40 s | The camera rises. **Same key and tempo as the bed**, now the full "O Christmas Tree" melody for strings, bells and warm brass. It grows for about 8 s and peaks when the whole tree is visible. |
| `new-year/roof-party-bed` | 16–32 s loop | A happy rooftop party: bright, danceable, about 120 BPM in 4/4, as if from a speaker. It cuts off dead at midnight, so it needs a strong beat. |
| `new-year/roof-frozen-bed` | 30–45 s loop | Time has stopped: glassy held tones, bowed vibraphone, a slow heartbeat. **Same key as the party.** Almost nothing happens. |
| `new-year/roof-midnight` | 35–45 s | Time restarts on a big first beat. "Auld Lang Syne" (traditional, public domain) as a joyful band arrangement at the **party's key and tempo**, ending on a held chord. |

Send each track's BPM, key and time signature.

---

# Checklist

**Batch 1: enough to build Christmas (10 images). Done, 22 December.**
`auto`, `cinema`, `bakery`, `bus-stop`, `billboard`, `home-a`, `home-b`, `home-c`, `tower`, `snow`, with their `anchors.md`

**Batch 2: finishes Christmas (7 images, 2 tracks). Done, 22 December.**
`home-d`, `home-e`, `chai-stall`, `tree`, `lamp`, `dog`, `family`; `city-bed`, `city-rise`

**Batch 3: enough to build New Year (6 images). Done, 22 December.**
`skyline-wide`, `skyline-tall`, `terrace-wide`, `terrace-tall`, `friends-left`, `friends-right`, with their `anchors.md`

**Batch 4: finishes New Year (5 images, 3 tracks). Done, 22 December.**
`cat`, `glass`, `cake`, `popper`, `sleeper`; `roof-party-bed`, `roof-frozen-bed`, `roof-midnight`

That's **28 images** and **5 tracks**. If time runs short, the scenes still work
without batches 2 and 4.
