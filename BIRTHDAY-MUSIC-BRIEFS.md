# LetterLove — music briefs for the birthday openings

Each of the four birthday openings (see `BIRTHDAY-ART-BRIEFS.md`) gets its own
music, plus one quiet track for reading the card afterwards. The code starts,
loops, fades and crossfades the tracks in time with what the recipient does.
These briefs say what each track must sound like and how it must be cut so that
works.

---

## How the music is used

A scene is interactive, so nobody knows how long it will last. Each scene's
music therefore comes in **two parts**:

- **`-bed`**: plays while the recipient is doing things. It **loops seamlessly** for as long as they take.
- **`-reveal`**: plays from the payoff moment (lights on, name formed, and so on). It starts on a strong first beat and ends naturally.

The code crossfades from the bed into the reveal in about 0.3–1.5 s (given per
scene), so **the two parts must be in the same key and tempo**, and sound like
the same piece: the reveal is the bed opening up, not a new song.

---

## Rules for every track

**Licence (the most important rule)**
- Only use music we can put in a commercial web app without paying per play or crediting anyone on screen. In order of preference:
  1. made for us, with written commercial rights (a composer, or an AI music tool on a **paid** plan that grants commercial use; free tiers usually don't);
  2. **CC0 / public domain** (for example FreePD.com, or public-domain recordings on Musopen or Wikimedia Commons);
  3. **Pixabay Music** licence (commercial use, no attribution needed).
- **Not allowed:** CC-BY tracks (they need on-screen credit), anything "royalty-free" that needs a subscription to stay licensed, and anything registered with **YouTube Content ID**. Recipients screen-record these cards and post them; a Content ID claim on their video is a terrible experience. Check the track's page for "Content ID" before choosing it.
- "Happy Birthday to You" (the melody and lyrics) is public domain in the US and EU, so new arrangements of it are fine. **Don't quote any other copyrighted song**, even a few notes.
- For every track, save the **source link and licence** (a screenshot of the licence page or the generation receipt) in `public/music/birthday/LICENCES.md`.

**Sound**
- **Instrumental only**, no singing and no spoken words, except where a brief says otherwise.
- Must sound good on **phone speakers**: the tune and rhythm sit in the mids; don't rely on deep sub-bass. Check it on a phone before choosing.
- Loudness: about **−16 LUFS** integrated, true peak no higher than −1 dBTP. All tracks at the same loudness, so nothing jumps.
- Stereo is fine, but it must still sound right in mono (phones are often mono).

**Cutting**
- `-bed` files: **loop seamlessly**. The last bar leads straight back into the first, with no gap, click, fade or reverb tail cut off. Cut exactly on bar lines, at a zero crossing. (If the reverb tail matters, overlap it onto the start of the file.)
- `-reveal` files: the **first downbeat at exactly 0.00 s**: no silence, no pick-up notes before it. End with a natural ring-out or a held chord, no fade-out.
- No silence trimmed onto the start or end of any file beyond what's stated.

**Delivery**
- **WAV (44.1 or 48 kHz, 16 or 24-bit)** or FLAC. If only MP3 is available, 320 kbps. We encode the smaller web versions ourselves.
- File names exactly as written, in `public/music/birthday/`.
- With each scene, send a short note: **tempo (BPM), key, time signature**, and the length of one bar in seconds.

---

## 1. Make a Wish — `wish-bed` and `wish-reveal`

The candlelit kitchen. Intimate, tender, a little magical. This is the
signature scene, so it uses the **"Happy Birthday" melody**.

### `wish-bed` (loop, 30–50 s)
- **Instruments:** a **music box** (or celesta) playing "Happy Birthday" slowly and simply, with a soft room reverb. You can add a very quiet felt piano or a warm pad underneath, but the music box leads.
- **Feel:** like a music box someone wound up in a dark room. Sparse, lots of air. A little rubato is fine as long as it still loops.
- **Tempo and metre:** **3/4** (the song is a waltz), about **72–84 BPM**.
- **When it plays:** fades in over 2 s as the first candle is lit. While they blow, it ducks low (to about 30% volume). It stops with the candles (the code fades it out in about 0.8 s, then there's 1 s of quiet while the smoke rises).

### `wish-reveal` (25–40 s)
- **Instruments:** the same melody, opened up: warm piano, soft strings, light bells or glockenspiel, perhaps gentle brushed percussion. Still tender, not a big band.
- **Feel:** the lights coming on in a room full of people who love you. A warm swell, not a fanfare.
- **Shape:** starts on a soft but full chord at 0.00 s (the lights come on exactly then), plays through the melody once, ends on a held chord.
- **Same key and tempo as the bed.** Crossfade time: none (the bed is already faded out), so the hit can be immediate.

---

## 2. The Surprise — `surprise-bed` and `surprise-reveal`

The dark living room, then the lights. The contrast is the joke: almost
silence, then a party.

### `surprise-bed` (loop, 20–40 s)
- **Not really music:** a quiet, tense **room tone**. A faint clock tick, the hum of a fridge somewhere, a muffled stifled giggle or "shh" from people hiding (wordless, very quiet), maybe a car passing outside.
- **Feel:** "something is about to happen." Keep it **very quiet** (around −30 LUFS is fine for this one; the rule above is for the music).
- **When it plays:** from the start of the scene until they flick the switch.

### `surprise-reveal` (loop after the intro, 45–90 s)
- **Instruments:** an upbeat, feel-good **party groove**: funky brass stabs, bright guitar or ukulele, claps, a bouncy bass line, tambourine. A short horn quote of "Happy Birthday" is a lovely touch but not required.
- **Feel:** a crowd shouting "Surprise!", confetti everywhere, everyone grinning.
- **Tempo and metre:** **4/4**, about **115–128 BPM**.
- **Shape:**
  1. **0.00 s:** a big hit on the downbeat (the lights come on exactly here). A crowd cheer of "Surprise!" layered in is welcome: real voices, no other words.
  2. A short intro (2–4 bars).
  3. Then a section that **loops seamlessly** (tell us the loop start and end times), because they then pull the bunting for as long as they like.
- **Crossfade time:** none (the switch cuts the bed off; the hit is immediate).

---

## 3. Balloon Release — `balloons-bed` and `balloons-reveal`

Golden hour on a hill. Hopeful, light, open, a little wistful.

### `balloons-bed` (loop, 30–60 s)
- **Instruments:** a gentle **fingerpicked acoustic guitar**, with glockenspiel or bells picking out a simple melody, and a soft breath of wind (as part of the track or added by us).
- **Feel:** a warm breeze, open sky, a happy daydream. Bright but calm.
- **Tempo and metre:** 3/4 or 6/8, about **88–100 BPM**.
- **When it plays:** from the start; each balloon released also plays a small chime from the code, so **leave the high register fairly free** (don't fill it with constant bell runs).

### `balloons-reveal` (25–40 s)
- **Instruments:** the same tune, with **soft strings rising** underneath and the guitar fuller. As if the camera has pulled back to see the whole wish in the sky.
- **Shape:** starts at 0.00 s as the full wish is complete and the heavy balloon starts drifting down. It swells for about 8–12 s, then settles as the envelope lands in their hands, and ends on a held chord.
- **Crossfade:** about **1.5 s** from the bed.

---

## 4. Dandelion — `dandelion-bed` and `dandelion-reveal`

Dusk in a meadow. Quiet, tender, intimate, a little dreamy. The calmest of the
four.

### `dandelion-bed` (loop, 40–60 s)
- **Instruments:** sparse **piano** or **celesta**, single notes and soft chords with long sustain, lots of silence between phrases. Optional: very faint crickets and evening air.
- **Feel:** holding your breath before a wish.
- **Tempo:** slow, about **60–70 BPM**, any time signature.
- **When it plays:** from the start. While they blow it ducks low, so the breath and the seeds are the focus.

### `dandelion-reveal` (20–35 s)
- **Instruments:** the same piano or celesta, with a warm pad or soft strings opening underneath.
- **Feel:** the seeds becoming their name in the sky: wonder, a gentle lift, nothing loud.
- **Shape:** starts at 0.00 s as the seeds start gathering into the name, and swells as the last seed drifts down. It ends ringing out softly.
- **Crossfade:** about **1 s** from the bed.

---

## 5. The card — `card-bed` (loop, 60–90 s)

Plays very softly while they read the birthday card, after any of the four
scenes.

- **Instruments:** a gentle, slow variation on **"Happy Birthday"**, on a music box or celesta with soft piano. Not the same arrangement as `wish-bed`, but it should sit comfortably after any of the four reveals.
- **Feel:** a warm afterglow. It must never compete with reading.
- **Tempo and metre:** 3/4, slow.
- **Loops seamlessly.** The code plays it at low volume and lets the recipient mute it.

---

## Optional: recorded sound effects — `public/music/birthday/sfx/`

The code can synthesise all of these, but **real recordings sound much
better**. The same licence rules apply (CC0 on Freesound.org, Pixabay sound
effects, or your own recordings). Short, dry, no music, trimmed tight to the
sound.

| File | What it is |
|---|---|
| `match-strike` | A wooden match struck and flaring into a flame (about 1 s) |
| `candle-light` | A tiny soft "fff" of a wick catching (under 0.5 s) |
| `blow-out` | A breath blowing out candles (about 1 s) |
| `switch-click` | A wall light switch flicked (under 0.3 s) |
| `popper` | A party popper going off (one, about 0.5 s) |
| `flag-flip` | Fabric flapping, a little cloth flutter (under 0.4 s) |
| `balloon-squeak` | A rubber balloon squeaking or rubbing (under 0.5 s) |
| `string-untie` | A soft string or ribbon being pulled loose (under 0.5 s) |

---

## Checklist — `public/music/birthday/`

| Scene | Files |
|---|---|
| Make a Wish | `wish-bed`, `wish-reveal` |
| The Surprise | `surprise-bed`, `surprise-reveal` (+ its loop start and end times) |
| Balloon Release | `balloons-bed`, `balloons-reveal` |
| Dandelion | `dandelion-bed`, `dandelion-reveal` |
| The card | `card-bed` |
| All | `LICENCES.md` (source link and licence for every file), and for each scene its BPM, key, time signature and bar length |

That's **nine music files**, plus the optional sound effects.
