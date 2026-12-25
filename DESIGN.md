# LetterLove — Design System

## Dashboard

The signed-in collection shares the homepage’s Valty wordmark and display
headings. Use Inter for names, controls and body text. Place the wordmark
on the left and the profile menu on the right. Greet the writer above
“My letters” and keep account details and sign-out inside the menu.
Default to a gallery of letters
with their personalized 1200 × 630 share images shown uncropped. Keep a
compact list for scanning messages and remember the reader’s choice.
Both layouts keep preview and sharing visible at every width.

## Templates and editor

- **Covers are honest** (`lib/gallery.ts`, `TemplateCover`). A template shows
  a scene only if the letter really opens with it. A letter sent without one is
  an open envelope in its own colours, with `previewText` as the letter's first
  line.
- **Borrowed openings** (`LOANS` in `lib/scenes.ts`). A template without scenes
  of its own may borrow one. The scene plays, then hands over to the template's
  own letter. Play it first and read every word in it: words that don't suit the
  occasion are replaced in `SceneWords`, and a cover that prints them gets its
  own frame in `LOAN_ART`.
- **Mirror Letter** (`components/mirror/`). The one letter that isn't read on
  the screen. Its photos never leave the phone unless the reader shares them.
- A new opening needs one entry in `SCENE_ART`. Scenes drawn in code use a
  frame of the finished scene, 1200 × 800, in `public/openings/covers/`.
- **Gallery** (`/templates`): the next occasion leads, then one sticky filter
  row, then the letters grouped by feeling. Filters live in the URL.
- **Editor** (`/templates/[id]`): three sections, "Your words", "How it opens"
  and "Lettering". The live preview and the share button stay in view.

> Status: **v0.6**: hero and chapters 2–3 approved; chapters 4 and 5 (with the footer) built, awaiting review. Anything marked
> **[OPEN]** is not decided yet. Decisions are recorded in the
> [Decision log](#decision-log) at the bottom, newest first.

---

## 1. North star

The reference is the hero mockup (blossom tree, boy with a rose, girl with
a flower crown, mailbox, falling petals). Everything on the site should feel
like it belongs in **that one illustrated world**:

**"A hand-drawn storybook, lightly watercoloured, on a breezy spring afternoon."**

### Principles

1. **Sketch and wash.** Pencil line art (graphite grey) with soft pink
   watercolour. No glossy 3D, no neon glow, no heavy glassmorphism.
2. **One world, one breeze.** Motion comes from one shared wind: petals,
   branches and grass all respond to the same gusts. Nothing moves for no
   reason.
3. **Calm over clever.** One "wow" moment per screen at most. The letter
   opening is the signature moment. Everything else supports it.
4. **Smooth or nothing.** Steady 60 fps on a mid-range phone. If an effect
   can't hold that, it gets simpler or goes.
5. **Words first.** This is a product for writing letters. Headlines are
   big, warm and readable, and the art frames the text, never fights it.

---

## 2. Colour

Sampled from the reference and normalised. Tokens live in `app/globals.css`
as CSS variables and are exposed to Tailwind.

### Core

| Token | Hex | Use |
|---|---|---|
| `--ll-rose-600` | `#E2306F` | Primary: CTAs, the pink headline word, links |
| `--ll-rose-500` | `#EC4D86` | Hover and lighter primary, icons |
| `--ll-rose-300` | `#F7A3C0` | Petals, hearts, decorative fills |
| `--ll-rose-100` | `#FCE3EC` | Badges, soft fills, selected states |
| `--ll-blush-50` | `#FDF3F6` | Page background (the "paper") |
| `--ll-sky-top` | `#F9D9E6` | Hero sky gradient, top |
| `--ll-sky-bottom` | `#FDEFF2` | Hero sky gradient, horizon |
| `--ll-ink-900` | `#2A2326` | Headlines (warm near-black, like pencil) |
| `--ll-ink-700` | `#4A4245` | Body text |
| `--ll-ink-500` | `#7A6F73` | Secondary text, captions |
| `--ll-graphite` | `#5B5457` | Illustration line colour, dividers drawn as "pencil" |
| `--ll-paper` | `#FFFFFF` | Cards and secondary buttons |

### Supporting (illustration only, never for UI chrome)

| Token | Hex | Use |
|---|---|---|
| `--ll-bark` | `#6E4B57` | Tree trunk, mailbox wood |
| `--ll-meadow` | `#B9A27A` | Grass tips, warm ground |
| `--ll-hill` | `#F4C9CF` | Distant hills |

**Rules**
- **One accent colour.** Rose is the only saturated colour in the UI. The
  current purple and orange gradients go away.
- Text on rose buttons is always white. Rose text sits on blush or white,
  never on rose-100.
- No pure black (`#000`) or pure grey anywhere. Neutrals are warm.
- **[OPEN]** Dark mode: proposed **not** for the landing page, since the
  storybook art is daytime. The app pages can decide separately.

---

## 3. Typography

Today the site loads **7 font families** (Inter, Playfair, Dancing Script,
Valty, Lucy, Rustic, ValentineCalligraph), and that mixing is part of why it
feels inconsistent. Proposal: **three roles, three families.**

| Role | Family | Where |
|---|---|---|
| Display | **Valty** (already the logo and hero headline) | h1, h2, the logo |
| Body / UI | **Inter** | Paragraphs, nav, buttons, labels |
| Hand | **Lucy** | Letter contents, little handwritten notes, signatures |

- Playfair is removed from `h1–h6`. Headings use Valty, and small headings
  (h4 and below) use Inter semibold.
- The lyrical body copy (the italic paragraph under the hero headline) uses
  Inter *italic*, as in the reference.

### Scale (desktop / mobile)

| Token | Size | Line height | Font |
|---|---|---|---|
| `display-xl` | 76 / 44 px | 1.0 | Valty |
| `display-l` | 56 / 36 px | 1.05 | Valty |
| `title` | 32 / 26 px | 1.15 | Valty |
| `lead` | 20 / 17 px | 1.6 | Inter italic |
| `body` | 17 / 16 px | 1.65 | Inter |
| `label` | 15 / 14 px | 1.2 | Inter medium |
| `caption` | 13 / 12 px | 1.4 | Inter |

---

## 4. Shape, space and depth

- **Spacing:** 4 px base. Section padding is 128 px on desktop and 80 px on
  mobile.
- **Max content width:** 1200 px. Text blocks are 640 px max.
- **Radius:** everything interactive is a **pill** (`9999px`). Cards are
  `24px`, the nav bar `20px`.
- **Shadows:** soft and tinted rose, never grey:
  - `--ll-shadow-sm`: `0 2px 8px rgb(226 48 111 / .08)`
  - `--ll-shadow-md`: `0 10px 30px rgb(226 48 111 / .12)`
  - `--ll-shadow-cta`: `0 10px 24px rgb(226 48 111 / .30)`
- **Glass:** used in only one place, the nav bar (`white/70` with an 16 px
  blur). Everywhere else is solid paper.
- **Texture:** a very faint paper grain over the whole page (about 3%
  opacity, static, generated once). It ties the UI to the illustration.

---

## 5. Components (landing page)

| Component | Spec |
|---|---|
| **Nav** | Floating glass bar with 20 px radius and 16 px inset from the viewport edges. Logo on the left, links in the centre, "My Cards" as a text link and "+ Create New" as a primary pill. |
| **Primary button** | Rose-600 pill, white Inter semibold 17 px, padding 16×32, `--ll-shadow-cta`. Hover lifts it 2 px and changes it to rose-500 (pointer devices only). Press scales it to 0.97. |
| **Secondary button** | White pill, ink-900 text, `--ll-shadow-sm`, same size as primary. |
| **Badge** | White pill with a rose-100 border, a rose sparkle icon and rose-600 italic Inter 15 px. |
| **Card** | White paper, 24 px radius, `--ll-shadow-md`, optional pencil-line border. |

---

## 6. Illustration — painted in code

**No image assets for the scene.** The whole hero world is generated in code
on one canvas, so every part of it can move, react to wind and respond to the
pointer. (The boy and girl, `hero-1.png` and `hero2.png`, are the only bitmaps
we keep. They are finished character art.)

- **Base:** the same approach as the template scenes in
  `components/card/scenes/` (`engine.ts`, `daylight.ts`, `loveKit.ts`). That
  means plain Canvas 2D, a `requestAnimationFrame` loop outside React, static
  layers painted once per resize into offscreen canvases, and only living
  things redrawn each frame. `daylight.ts` → `cherryMeadow` already paints a
  cherry tree, hills and a meadow; the hero reuses and extends that kit.
- **Style:** restyled to match the characters, with thin graphite outlines
  (`--ll-graphite`) over soft pink washes, warm bark, and blush hills instead
  of the templates' blue sky and green meadow.

| Scene element | Painted | Alive? |
|---|---|---|
| Sky gradient with soft clouds | once per resize | clouds drift slowly |
| Distant blush hills (2 ridges) | once per resize | slow parallax on pointer |
| Cherry tree trunk and branches (left) | once per resize | — |
| Blossom clusters (3–5 sprites, cached) | sprites cached | **sway with wind**, spring lag |
| Mailbox and picket fence (right) | once per resize | mailbox flag lifts when the letter goes |
| Grass strip, both corners | blades as cached strokes | **ripple with wind** |
| Petals, small hearts | per frame | **fall, tumble, pushed by gusts** |
| Boy and girl (PNG, DOM layers) | — | subtle parallax |

### Interaction
- **Pointer is wind.** Moving the cursor fast stirs a local gust that pushes
  nearby petals and bends grass.
- **Tap or click a branch** to shake loose a burst of petals.
- **Touch:** the same, by tap or swipe. Scrolling is never blocked.

---

## 7. Motion

### The wind system (the hero's signature)

One small `wind` object, sampled by everything:

- **Gusts alternate sides.** A gust comes from the left, settles, then one
  comes from the right, every ~4–7 s with randomness. Between gusts there is
  a light breeze. Strength eases in and out, never snapping.
- **Petals:** about 50 on desktop and 20 on mobile. They tumble (fake 3D via
  scaleX and rotation), drift down, and get pushed sideways by gusts. Most
  come off the tree and some blow in from the side the gust comes from.
- **Blossom clusters:** rotate a few degrees around their branch base,
  following the wind with a spring delay so they lag the gust.
- **Grass:** each blade bends by `wind × height` plus a little noise.

### Curves and timing (existing tokens, kept)
- `--ease-out-soft` for anything entering.
- `--ease-out-strong` for UI feedback.
- Durations: UI 150–250 ms, entrances 600–900 ms, ambient loops 4–8 s.

### Performance budget
- **No three.js on the landing page.** Canvas 2D for the scene, and
  HTML-in-Canvas only for the letter.
- Static layers are cached, with a target under 2 ms of JS per frame. The
  canvas DPR is capped at 2 (1.5 on mobile).
- Loops pause when the hero is off-screen or the tab is hidden.
- `prefers-reduced-motion`: one static frame with a few resting petals, no
  wind, and the letter shown open.

---

## 8. Signature moment: the letter (inside the hero)

The hero **pins** while you scroll, and the letter story plays inside the
same scene:

1. The scene sits idle, with wind, petals and the headline.
2. As you scroll, the headline and buttons lift away, and an envelope slides
   out of the mailbox (its flag pops up) and floats to the centre on the
   wind.
3. The rose wax seal breaks, the flap opens, and the letter rises out and
   unfolds. Its text types in using **Lucy**.
4. A final gust carries a swirl of petals across the scene, the pin
   releases, and the page continues.

**Tech:** the letter is real HTML (selectable, accessible, crawlable) drawn
*into* the scene canvas with the **HTML-in-Canvas API**
(`layoutsubtree` / `drawElementImage`), so petals can fly in front of and
behind it, and the paper can be lit and shaded like the rest of the scene. In
browsers without the API it falls back to the same letter as a DOM layer
positioned over the canvas, with the identical choreography.

The envelope look takes its cues from `LetterCeremony.tsx`: cream paper,
graphite pencil edges, a rose wax seal and no gloss.

---

## 9. What gets removed

The continuous three.js "world" built in the last round (sky dome, paper road,
camera flight, bloom and post-FX, particle field, 3D milestone ribbon,
postcard ring) is retired, and `three` comes off the landing page entirely.
It was the main source of lag and of the off-brand look. The sections below
the hero go back to plain DOM for now and will be redesigned **one at a time,
after the hero is approved**.

---

## 10. Where it lives (implementation)

| Piece | File |
|---|---|
| Tokens, buttons, badge | `app/globals.css` (`--ll-*`, `.ll-btn`, `.ll-btn-primary`, `.ll-btn-secondary`, `.ll-badge`) |
| Hero section (pin, copy, letter mode) | `components/HeroSection.tsx` |
| Scene: wind, petals, the letter story | `components/hero/scene.ts` |
| Painted backdrop: fit, motion-weight map, door, blossom points | `components/hero/backdrop.ts` (positions in the art are in `SPOTS`; which parts move is set in `weights()`) |
| Wind on the painting (per-pixel shader) | `components/hero/windGl.ts` |
| The letter (real DOM) | `components/hero/HeroLetter.tsx` |
| Chapter 2: "Tell us one small thing" | `components/HowItWorks.tsx`, its six letters in `components/how/sampleLetters.ts`, styles under "Chapter 2" in `app/globals.css` |
| Art briefs for chapters 2–5 | `ART-BRIEFS.md` |
| Chapter 3: "How they'll open it" | `components/OpeningScenes.tsx`; the canvas in `components/chapters/SceneStage.tsx` (lazy-loaded); scenes registered once in `components/card/scenes/factories.ts` |
| Painted bands for chapters 3–5 (CSS, three-piece fit) | `components/chapters/ArtBand.tsx`, `.ll-band*` in `app/globals.css`; height `--ll-bh` per chapter |
| The demo name shared by chapters 2 and 3 | `components/chapters/demoName.tsx` |
| HTML-in-Canvas detection and types | `lib/html-in-canvas.ts` |

**Tuning knobs in `scene.ts`:**
- **Palette:** the constants at the top.
- **Wind:** gust length and spacing in `stepWind`.
- **Petal and heart counts:** in `makeLiving`.
- **The story's scroll timings:** in `story()`. Each beat is a `span(a, b, p)`
  over scroll progress 0–1.
- **The scroll length:** `h-[300vh]` in `HeroSection.tsx`.

---

## 11. The page as one day (chapters below the hero)

The landing page is one walk through the hero's world, from afternoon to
night. The sky's colour marks each chapter, and the letter from the hero is
the thread: it gets written, given an opening, timed, and sent.

| # | Chapter | Sky | What it does | Status |
|---|---|---|---|---|
| 1 | Hero: the letter arrives | afternoon | (§6–8) | Done |
| 2 | "Tell us one small thing" (`#how-it-works`) | golden hour | The visitor types their person's name. They see a real interview question with an example answer. A tone chip rewrites the same memory in that voice, in Lucy. | Done |
| 3 | "How they'll open it" | sunset | The real opening scenes play live in one framed window, with a strip to switch between them. | Done |
| 4 | "The next reason to write" | dusk | Upcoming occasions from `lib/occasions.ts` hang as envelopes on a clothesline, with a countdown. | Built, in review |
| 5 | "Your turn" and the footer | night | The visitor types "To: ___" on an envelope and seals it; the envelope flies into the mailbox and lanterns rise. Support is one quiet line here. | Built, in review |

**Chapter 2 details**
- **Sky:** it starts at `--ll-sky-bottom` (the hero's horizon) and warms to `--ll-golden-top` / `--ll-golden-bottom`. Two soft window-light shafts and six CSS petals drift through it (no canvas). The petals are hidden under reduced motion.
- **Controls are native:**
  - the tone chips are real radios inside labels (arrow keys work), styled with `:has(:checked)`;
  - the name is a plain text input that fills "Dear ___," live.
- **The letter:**
  - The six letters are pre-written, so tapping a chip costs no AI call.
  - The paper reserves the height of the longest letter, so switching tones never shifts the layout.
  - It types out (14 ms per character) the first time it is 40% on screen, and again on each tone change. Under reduced motion it appears all at once.
  - Screen readers get the full text once it's written.
- **Scroll entry:** both columns rise in on a `view()` timeline, behind `@supports` and `prefers-reduced-motion: no-preference`. It's decorative, so there's no JS fallback.
- **Art:** `public/ch2-desk.webp` (282 KB, from the 2400×1500 PNG).
  - Desktop: it covers the section, anchored to the bottom so the desk is always in view, with the top fading in from the hero's horizon.
  - Layout over the art: the heading sits on the wall with a soft light patch behind it (rose on the bare peach wall is only about 2.5:1 contrast), the questions sheet lies on the desk, and the letter stands on the empty spot of the desk.
  - The left column is inset by 8vw, so the polaroid, the jar and the pens stay visible.
  - Phones (redesigned):
    - Order: the heading on a wall-coloured background, the interview question as a taped note, then the window and desk (`ch2-desk-m.webp`, a 1100 px portrait crop, 129 KB) with the letter lying on the desk. Below the painting the wood continues in CSS, ending at the desk's front edge.
    - The name is edited on the letter itself: "Dear ___," is an input that grows with the name (`field-sizing: content`, with a fixed-width fallback).
    - The six tones sit in a 3×2 bar that stays at the bottom of the screen while the letter is in view, so every tap is seen landing on the letter. The section uses `overflow: clip` instead of `hidden` so the sticky bar works. Targets are 44 px tall.

---

**Chapter 3 details**
- **Sky:** light peach at the top, where the heading sits (on coral, rose drops to about 2.5:1, so rose is kept for the large headline word and the small label is ink-700). It turns coral through the middle and ends with a warm glow at the horizon. A CSS sun sits just behind the hills on the right.
- **Art:** `public/ch3-sunset.webp` along the bottom, fitted with the hero's three-piece rule in CSS (`ArtBand`). On desktop the band is scaled to the screen width (`--ll-bh: max(42.9vw, 36svh)`), so the meadow never stretches. On phones it squeezes slightly (`46vw`). The content leaves 30% of the band's height clear below it, so the meadow shows under the window.
- **The window:**
  - It plays the real scene, the same factory and engine as the full-screen player.
  - The frame is a paper mount. On phones it is phone-shaped (`min(80svh, 740px)` tall, full width), because the scenes are composed for a full phone screen and a 4:5 frame squeezed them into their own hint line. On wider screens it is 16:10, as large as the screen's height allows (`min(100%, 1000px, 76svh × 1.6)`). The "from Kabir" title is hidden on phones, where it sat on the scenes' own top decorations.
  - It runs only while the window is within 120 px of the screen, and the scene code downloads only then.
  - It spells the name typed in chapter 2, and the letters are from "Kabir".
  - Nothing is drawn over the scene: it is a polaroid, and the title, the scene's hint line, replay and sound (44 px) sit on the paper strip underneath. At the finale, a **Use this opening** button appears there and links to that family's template.
  - Sound is off until the visitor turns it on, and it's muted whenever the window is off screen.
  - The canvas uses `touch-action: pan-y`, so a vertical swipe still scrolls the page. Every scene can be played with taps.
  - Under reduced motion the scene doesn't start on its own, and a "Play the opening" button starts it.
- **Picker: stamps** (`components/chapters/StampPicker.tsx`):
  - Every opening is a postage stamp: perforated paper (a CSS mask), a little poster in the scene's own colours with its emoji and family, and its name.
  - The stamps lie at slight hand-placed tilts. The chosen one straightens, lifts, and gets a heart postmark.
  - Family tabs (All · Love · Confession · Diwali, with counts) sit above as a segmented control.
  - The row scrolls sideways when the stamps don't fit, and is centred when they do. It has edge fades only where there are more stamps, arrows for mouse users, and swipe for touch.
  - It scales with the catalogue: a new scene is one more stamp, and a new family is one more tab.
  - Both groups are native radios.
- **Default scene:** Petal Rain, the hero's cherry tree.

**Painted positions.** Chapters 4 and 5 tie code to points in their paintings. The points are in art pixels (the art is 2400 × 1030). Each chapter sets `--u: calc(var(--ll-bh) / 1030)`, one art pixel at the band's size. Points in the left piece are measured from the left edge, and points in the right piece from the right edge, because those pieces are pinned there (§10, `ArtBand`).

| Painting | Point | Art px |
|---|---|---|
| `ch4-dusk` | left hook cradle | (250, 445) |
| `ch4-dusk` | right hook cradle | (2148, 445) |
| `ch5-night` | mailbox door | x 2135–2220, y 623–735 |
| `ch5-night` | flag pivot / flag box | (2247, 696) / x 2233–2306, y 683–710 |
| `ch5-night` | post lantern | (2161, 803) |
| `ch5-night` | fairy-light bulbs | (271, 366) … (789, 250), 8 bulbs |

**Chapter 4 details** (`components/NextOccasions.tsx`, `#occasions`)
- **Sky:** dusk, pale mauve under the heading, lilac behind the line, and the sunset's last pink at the horizon.
- **Heading:** "The next reason to write." The accent word uses `--ll-dusk-rose` (#b0174f), because rose-600 is under 3:1 on lilac. A pill below says what's next ("Next up: New Year, in 35 days").
- **The line:** an SVG cord tied to the two hooks, sagging 5% of its length. Envelopes are pegged on the same curve, tilt a little with its slope, and sway in the wind. They are pegged up one by one as the line scrolls into view (`view()` timeline; decorative, so no fallback).
- **The envelopes:** the next occasions from `lib/occasions.ts` (`upcomingOccasions`, one per template, ignoring `leadDays`). Each envelope shows the template's emoji as a stamp, the name in Lucy, the date, and the countdown as a postmark. Each one is a link to its template. The soonest one is ringed.
  - How many fit: two on phones, three on tablets, four plus "Just because" (any day, love letter) on desktop.
- **Dates:** the page is cached and revalidated every 6 hours. The server's day is used for the first paint, and the browser's day straight after hydration (`useSyncExternalStore`), so the countdown is never stale and never mismatches.

**Chapter 5 details** (`components/YourTurn.tsx`, `#your-turn`)
- **Sky:** night (#2B2748 → #4D4170), a moon at the upper left where the painting's light comes from, and two layers of seeded CSS stars (one twinkles). The fairy lights in the tree glow and twinkle, and the lantern on the mailbox post glows.
- **The envelope:** paper with a flap, a heart stamp, and "To: ___" in Lucy. The name is the one typed in chapter 2 (the `DemoNameProvider` now wraps chapters 2–5).
- **Posting it** ("Seal it and post it"):
  1. The wax seal presses down.
  2. The mailbox door swings open, and the envelope flies in an arc into it (Web Animations API, positioned in the section's own coordinates, so scrolling mid-flight is safe).
  3. The door shuts, the flag goes up, and a flock of paper lanterns rises from the meadow.
  4. "Posted to Aarohi ♥" replaces the envelope, with the real call to action, "Write Aarohi's letter", and "Post another".
- **The door and flag** are cut out of the same image in CSS (same scale, clipped to their shape), so they can move. The door is hinged at the bottom (3D `rotateX`), with the dark inside of the box behind it. The flag's painted original is covered by a patch of the box's side from just above it.
- **Reduced motion:** no flight, no drifting lanterns. Posting raises the flag at once and shows the lanterns resting in the sky.
- **Support** is one quiet line: "you can buy me a chai" opens the UPI QR in a native `<dialog>`. It closes on Esc, on the close button, or on a tap outside it. It replaces the old "Support the Journey" section; `#support` still lands here.
- **Layout:** on desktop the words sit in the open sky between the canopy (art x 1080) and the mailbox (art x 2120). On phones the painting is cropped to a close-up of the mailbox (art x 1700–2400, y 500–1030, pinned bottom right, `--u = 100vw / 700`), so its door is about 47 px wide instead of 18 px; the tree and its fairy lights are off-screen there. Tablets show the whole painting under the words.
- **Footer: a sign-off** (`Footer night`, `SignOff` in `components/Footer.tsx`). The landing page ends like the letter it's about: "With love," in Lucy, "LetterLove ♥", the quote, the links in one quiet row with dots between them, three small social icons, and a line of credits, on the meadow's dark ground (`--ll-night-ground`) with a few fireflies. The couple illustration (`footer1.png`) stays on the day footer only, since its line-art style clashes with the painted world. Other pages keep the day footer. The social links have accessible names.
- **Removed:** `MilestoneTracker` and `SupportMe`.

---

## Open questions

- None blocking the hero. The open items for later are dark mode for app
  pages and the order in which the remaining sections get redesigned.

---

## Decision log

| # | Date | Decision | Why |
|---|---|---|---|
| D28 | 2026-12-24 | Every template opens with a scene, most of them borrowed, and the gallery is grouped by feeling. Replaces the envelope grid of D26. | 21 of 29 letters opened in a plain envelope, so most recipients never saw what makes the product different. D26's worry was covers that promise a scene the letter doesn't have; now the letter has it. |
| D27 | 2026-12-22 | The About page is a founder's letter lying in the hero's meadow, followed by real product examples, and ends at the sunset signpost. Only its first line and signature are in Lucy; the rest is Inter. | The old icon cards and gradient blobs didn't belong to the painted world, and a long passage in Lucy was hard to read. |
| D26 | 2026-12-22 | The gallery, editor and dashboard share one warm palette. Template covers show the real opening or an envelope, and borrowed art is gone. | Most templates reused another template's painting, so the cards repeated and promised scenes the letter didn't have. |
| D25 | 2026-11-28 | Chapter 5 on phones becomes a close-up of the mailbox; the landing page's footer becomes a letter's sign-off, without the couple illustration. | User choice. On phones the whole painting was a thin strip with a mailbox too small to see the envelope go in, and the column footer and line-art couple didn't belong to the storybook. |
| D24 | 2026-11-27 | Chapter 5 is built. The visitor addresses and posts an envelope into the painted mailbox, and lanterns rise; support is one line opening a QR dialog; the footer goes dark to match. `MilestoneTracker` and `SupportMe` are removed. | It ends the day the page began: the letter goes back into the mailbox it came out of in the hero. |
| D23 | 2026-11-27 | Chapter 4 is built: the next occasions hang as envelopes on a clothesline between the painted posts, with live countdowns. | A reason to come back and write, tied to real dates. |
| D22 | 2026-11-27 | The Drafts keeps phone proportions (about 1.9:1) and narrows in short windows instead of squashing. | In wide, short windows the chat slid under the header. |
| D21 | 2026-11-27 | Chapter 3's window becomes a polaroid. The scene has the whole picture, and the title, hint, replay, sound and "Use this opening" move to the paper strip underneath. | Each scene lays itself out for the full window, so anything drawn over it collides with some scene. The Drafts on desktop was the visible case. |
| D20 | 2026-11-27 | The hero letter's ruled lines are moved into phase with its text (`backgroundPosition` 108px), the same rule as chapter 2. | The words floated between the lines. |
| D19 | 2026-11-27 | Chapter 3's chip list is replaced by stamps with family tabs, and the phone frame becomes phone-shaped. | The chips looked plain, and they won't scale as templates are added. In the 4:5 frame, scenes like The Drafts collided with their hint line. |
| D18 | 2026-11-27 | The name typed in chapter 2 is shared with chapter 3 (`DemoNameProvider` around both), and chapter 3's scene spells it. | The chapters should feel like one letter moving down the page, not separate demos. |
| D17 | 2026-11-27 | Chapter 3 runs the real opening scenes live in a framed window over the sunset meadow. Only one scene runs at a time, only near the screen, and the scene code is loaded on demand. | The scenes are the product's biggest difference, and the old page never showed them. |
| D16 | 2026-11-27 | Redesign chapter 2 for phones: the letter lies on the painted desk, the name is edited on the letter, and the tones sit in a bar pinned to the bottom of the screen. | In the stacked layout the tones were above the letter, so a tap changed text that was off screen. |
| D15 | 2026-11-27 | The chapter art has arrived (`ch2`–`ch5`, as WebP in `public/`). Chapter 2 now uses the painted desk. `ch3`–`ch5` wait for their chapters. | Same approach as the hero: painted scene, code motion. |
| D14 | 2026-11-27 | Chapter 2 replaces Features: an interactive demo with the real interview question, a name field, and six pre-written tone versions of one letter. | Show the product instead of describing it, at no AI cost. |
| D13 | 2026-11-27 | Remove the testimonials section, and the "Stories" link in the nav and footer. | The quotes weren't from real users, and a love-letter site can't afford fake social proof. |
| D12 | 2026-11-27 | Below the hero, the page becomes five chapters through one day (§11), each with a painted band (`ART-BRIEFS.md`) and a code-painted sky. Built one chapter at a time. | The user wants the whole page to feel immersive, not a stack of cards. |
| D11 | 2026-11-27 | Bend the backdrop per pixel with a small WebGL shader (`components/hero/windGl.ts`) instead of tiles. The pointer push is now smooth. Without WebGL the art is drawn unbent. | The tiles tore the painting, worst on hover. A smooth per-pixel field can't tear. |
| D10 | 2026-11-27 | Use one painted backdrop (`public/hero-background.webp`: tree, meadow, mailbox, fence) instead of drawing the scene in code. Code adds the motion: the canopy and grass are split into a grid of tiles moved by the wind, the mailbox door is cut from the art so it can swing open, and a flag is added. | The code-drawn tree, mailbox and grass looked unnatural next to the hand-drawn characters. Painted art and code motion keep both the look and the interactivity. |
| D9 | 2026-11-27 | The hero is built: the copy follows the reference, and the scene scrolls through mailbox → envelope → seal → letter. `three` has been removed from the project. | It implements D5–D8. |
| D8 | 2026-11-27 | Use Lucy as the Hand font. | User choice. Casual and personal. |
| D7 | 2026-11-27 | Draw the letter into the scene with HTML-in-Canvas, with a DOM fallback. | User choice. It keeps real text while letting it live in the scene. |
| D6 | 2026-11-27 | The letter moment plays inside the pinned hero, and the envelope comes from the mailbox. | User choice. One continuous story. |
| D5 | 2026-11-27 | Paint the whole hero scene in code (Canvas 2D, template-scene kit), with no art assets except the two characters. | User direction. Everything can be interactive and wind-driven. |
| D4 | 2026-11-27 | Retire the three.js world entirely. | It felt laggy and was off-brand next to the storybook art. |
| D3 | 2026-11-27 | Keep the scroll-driven letter opening as the signature moment. | It's the only section the user liked. |
| D2 | 2026-11-27 | The reference hero screenshot is the art direction for the whole site. | User direction. |
| D1 | 2026-11-27 | Build the design system first, then the hero, then the other sections one by one. | User direction. |
