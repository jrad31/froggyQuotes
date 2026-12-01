# Frog template

One generic program for the series' ink frog (*Tawjihat, Najm, Daqaiq, Wahdati, Nur, Lisan…*).
You give it the language, the text and a mood. It produces the whole video:

1. the ink hand writes your text on rice paper (Arabic right to left, French left to right);
2. the text lifts to the top as the painting's inscription;
3. the frog's **mood scene** blooms below and plays, with its own composed music.

1080×1920 (9:16), 24 fps, about −14 LUFS. Built on the same Lemo-Opuscar ink-wash engine as every episode.

## Make a video

Write a small JSON file (examples in `examples/`):

```json
{
  "lang": "ar",
  "lines": ["إذا لم أجد خِلاًّ تقياً فَوِحدتي", "ألَذ وأشهى من غَوِيٍّ أُعَاشِرُه"],
  "author": "الشافعي",
  "mood": "sad"
}
```

| Field | Meaning |
|---|---|
| `lang` | `"ar"` (Arabic, right to left), `"fr"` (French) or `"en"` (English), both left to right |
| `lines` | the text, **one entry per line**, exactly as it should appear: `["first line", "second line", "third line"]` (each line in its own quotes, separated by commas). A `\n` inside an entry also starts a new line |
| `text` | instead of `lines`: one long text, wrapped to the page automatically; write `\n` where you want to force a new line, e.g. `"first part\nsecond part"` |
| `author` | optional; written smaller, after a short pause |
| `mood` | one of the moods below (default `happy`) |
| `voice` | optional: `"ar"`, `"fr"` or `"en"` reads the text aloud, line by line as the hand writes it, with **no music under the voice**; the frog's scene after it keeps its mood music (sound effects stay, a little lower). Missing, empty or any other value: no voice, music only. See "Voice" below |

### Voice

| `voice` | Voice | Engine |
|---|---|---|
| `"ar"` | Hamed, Saudi Arabic, male (`ar-SA-HamedNeural`) | Microsoft neural voice, **online** |
| `"fr"` | Rémy, French, male (`fr-FR-RemyMultilingualNeural`) | Microsoft neural voice, **online** |
| `"en"` | George, British English, male (`bm_george`) | Kokoro, **offline** (Apache 2.0) |

Each line is spoken as it is written; a line the voice needs longer for is written more slowly, so the video grows to fit the speech. The author line is read too. The voice files are kept in `videos/<name>/voice/` (and cached, so rebuilding doesn't fetch them again).

- The voice is chosen by `voice`, not by `lang`: give `"voice": "ar"` to Arabic text, and so on (the build prints a note if they differ).
- The online voices need an internet connection, and the text is sent to Microsoft's speech service to be spoken. If it can't be reached, the build stops with a message: try again, or remove `voice` to build with music. Check Microsoft's terms before publishing commercially; the offline English voice has no such limit.
- To change a voice, edit the `VOICES` table at the top of `music/voice.py` (the voice names are in `voice-samples/`, or list them all with `python -m edge_tts --list-voices` from the library's Python).

Then, from **PowerShell or cmd** in this folder (it finds Git Bash by itself; "Git for Windows" must be installed):

```powershell
.\make examples\ar-wahdati-sad.json
```

`bash` and `sh` are not on the Windows PATH, so typing `bash make.sh …` in PowerShell fails with "not recognized": use `.\make` instead. From inside Git Bash the equivalent is `sh make.sh examples/ar-wahdati-sad.json`.

**On a Mac or Linux** (`.\make` is Windows only), use the shell scripts from the Terminal, in this folder:

```bash
sh make.sh examples/ar-wahdati-sad.json
```

```bash
sh previews.sh sad happy
```

They look for the Lemo-Opuscar library in `~/lemo-opuscar` (where its setup script installs it); if it is elsewhere, set `LIB`, e.g. `LIB=/path/to/lemo-opuscar sh make.sh examples/ar.json`. Needs Node, ffmpeg 7+ and the library's Python environment, as on Windows. The Mac path has not been tested here.

The video lands in `videos/<file name>/<file name>.mp4`, with `poster.jpg`. Each video folder is self-contained: change its `video.json` and run its own `build.sh` to rebuild it. The timing adapts to the text: longer lines are written more slowly, and the text stays long enough to read before the scene starts.

Other commands (PowerShell; in Git Bash use `sh make.sh …` and `sh previews.sh …`):

```powershell
.\make --help
```

```powershell
.\make --moods
```

```powershell
.\previews
```

```powershell
.\previews sad happy
```

## The moods

Short previews of every mood (scene only, with its music) are in `previews/`: one `<mood>.mp4` each, all of them in `all-moods.mp4`, and a still of each in `sheet.jpg`.

| Mood | What the frog does | Set | Music |
|---|---|---|---|
| `happy` | smiles, sways, closes his eyes in bliss, two little hops | sun, birds, grass | bright pipa tune, cello pizzicato, woodblock (112 bpm), F gong pentatonic |
| `peaceful` | breathes slowly, closes his eyes; the red cup steams beside him | low sun, mist | xiao (bamboo flute) and guqin, slow |
| `lonely` | small in a wide night; looks left, right, down, then up at the moon | moon, one falling leaf | xiao in D yu (minor pentatonic), guqin harmonics, wind |
| `sad` | sinks; lids slant, mouth falls; a single ink tear | rain, ripples | erhu lament in D yu, cello drone, the series' falling note, a drip |
| `celebrating` | hops and cheers, eyes squeezed with joy | ink fireworks, red confetti | drums, gongs, firecrackers, fast pipa tune (132 bpm) |
| `thinking` | eyes up, lopsided mouth, thought bubbles… then the idea | bubbles, an idea flash | tick-tock woodblock, pizzicato; glockenspiel at the idea |
| `surprised` | calm, then jumps: wide eyes, open mouth; blinks | burst lines | gong, cymbal, timpani, erhu glissando |
| `sleepy` | nods off, jerks awake, yawns, falls asleep | moon, sleep bubbles | music-box lullaby (72 bpm, 3/4), low guqin |
| `lovely` | sits with his girlfriend (eyelashes, a plum blossom): glances, both blush, dreamy eyes, she leans toward him | moon, plum branch, red hearts rising | xiao (him) and erhu (her) duet over zither arpeggios, 72 bpm |
| `friends` | walks happily beside his friend (round glasses); they look at each other, laugh, hop together | hills and trees passing by | walking tune, 108 bpm: woodblock on every step, pipa and erhu answering each other |
| `facepalm` | notices something stupid, slaps his hand on his face, shakes his head, drags the hand down: deadpan | misty hills | tick-tock… a slap, the series' falling note, a tired erhu sigh |
| `shocked` | the "shocked face" meme: hands on his head, eyes popping, jaw dropped, forehead wrinkled, a sweat drop | three punch-in zooms | "dun, dun, DUNNN": cellos, double basses and timpani on each zoom, tremolo strings |
| `headwall` | bangs his head against a wall five times (the wall cracks more each time), then slides down, dizzy | brick wall, cracks, dust, circling stars | a thud and a crack per bang, rising erhu stabs, gong on the last; music box for the stars |
| `laugh` | smirks, snorts, chuckles, then laughs like crazy: eyes shut, mouth wide, hands on his belly, tears, flops over | flickering laugh lines | staccato erhu and pipa "ha-ha-ha" in falling pairs over a bouncing pizzicato |
| `laughVs` | laughs at another frog: an ink drop splats on the other frog's head, ours points and laughs until he cries; the other blushes, glares, steams, turns away | falling ink drop, splat | a splat, the laughter, his steam hissing, a sulky "humph" |
| `wink` | a cool smirk, a wink with a glint, a second wink with a little nod | sparkles | smooth pizzicato groove (96 bpm), a click and a glockenspiel glint on each wink |
| `smoke` | draws on a long pipe (its ember glows red), blows three smoke rings, then a long cloud | pipe, smoke rings, exhale | low guqin and xiao; inhales, the ember crackling, slow exhales |
| `dance` | dances: arms up waving, stepping and swaying, then claps on the beat, then hops | misty hills | 120 bpm: frame drum, claps, shaker, pizzicato riff, pipa hook |

The writing part of the music follows the mood too: bright moods in F gong at 84 bpm, sad and lonely in D yu, calm ones slower. Its erhu melody is generated from your lines (one phrase per line, the last one coming home).

## How it is built

| File | Role |
|---|---|
| `engine/main.js` | the page: text layout and timing, the ink hand, the frog rig (turn, lids, smile/frown, mouth, tear, hands, feet, blush, lashes, glasses), a cast of extra frogs, the props and the eighteen moods |
| `engine/ink.js`, `engine/comp.js` | the ink-wash brush engine and rice-paper compositor (from the Lemo-Opuscar Chinese Ink Wash style) |
| `engine/build.sh` | the per-video build: events → score → reading check → render → mux → poster |
| `music/score.py` | the mood-driven score; reads the page's timeline from `events.json`; with a voice, mixes the speech and drops the music under it (the scene keeps its music) |
| `music/voice.py` | the optional voice: speaks each line (`voice` in `video.json`) into `voice/`, which the page and the score then use |
| `make.sh`, `previews.sh` | make a video; render the mood previews |

## Extending it

All the changes below are made in the template (`engine/` and `music/`), never in a finished `videos/<name>/` folder: `make.sh` copies the template into each new video. To fix an old video, run `make.sh` on its `video.json` again.

### Add a mood

A mood has two halves that share one clock: **τ = seconds since its scene started** (τ = 0 when the scene has finished blooming in).

**1. The picture: add an entry to `MOODS` in `engine/main.js`.**

```js
proud: {
  dur: 8,                                   // length of the scene in seconds
  frog: [540, 1400, .6],                    // where he sits: x, y (his chair line) and scale
  ev: [[1.0, 'puff'], [4.0, 'end']],        // sound cues: [τ, name]; the music reads them with ev('name')
  keys: [                                   // his face over time: [τ, expression], eased between keys
    [0, {}],
    [1.0, { lid: .3, frown: -20, look: [0, -.4] }],
    [4.0, { lid: .25, frown: -30 }],
  ],
  extra: τ => ({ droop: breathe(τ, 6, 3), dy: hop(τ, 2.0, 40) }),   // optional motion added on top
  bg: τ => { ranges(); sun(800, 960, 70); ground(); },              // the set, behind the frog
  fg: (τ, tp, e, F) => confetti(τ, 1.0),                            // optional, in front of the frog
  cam: τ => [1 + .05 * eio(seg(τ, 0, 8)), [540, 1400]],             // [zoom, pivot point]
},
```

The frog's expression keys (all optional, missing ones fall back to neutral):

| Key | Meaning |
|---|---|
| `lid` | 0 = eyes wide open … 1 = shut. A number, or `[left, right]` for a wink or a lopsided look |
| `slant` | inner ends of the lids raised: sad / worried (try 10–30) |
| `frown` | corners of the mouth: positive = down (sad), **negative = smile** (try −30) |
| `skew` | mouth lopsided, positive = left side up (smirk, thinking) |
| `open` | lips parted: 0.3 = a little, 1 = shouting, 0.9 = yawn |
| `look` | where the pupils look, `[x, y]` from −1 to 1 (y negative = up) |
| `pup` | pupil size (0.55 = shocked, 1 = normal) |
| `yaw` | head turn: ±0.6 = glance, ±1.0 = looks over his shoulder (negative = to the left of the screen) |
| `tilt` | head tilted, radians (±0.1 is plenty) |
| `droop` | whole head sinks, in pixels (sadness, sleep) |
| `blush` | 0–1: hatched blush on his cheeks |
| `wrinkle` | 0–1: forehead wrinkles above the eyes (shock) |
| `palm` / `drag` | facepalm: `palm` 0→1 raises one hand over his eyes, `drag` 0→1 drags it down to the mouth |
| `hold` | 0–1: both hands up on the sides of his head (shocked meme) |
| `belly` | 0–1: both hands holding his belly (laughing) |
| `point` | 0–1: one hand pointing at someone on the right of the screen |
| `raise` | 0–1: both arms up (dancing); they wave with `armPh` from `extra` |
| `pipe` / `pipeOut` | holds a long pipe at the corner of his mouth (red ember) / takes it away from the lips to exhale |
| `lid: [l, r]` | a wink: one lid shut, e.g. `[.95, .4]` |

`extra(τ)` can also return `tear` (0→1 rolls one tear), `sweat` (0→1 a sweat drop slides down), `blink` (0→1 closes the lids), `shake` (horizontal tremble in pixels), `dx` / `dy` (move him: lean, bang, hop), `walk` (a phase in radians: draws two feet stepping in turn; grow it with time, e.g. `τ * 2π * 1.8`) and extra `tilt` / `droop` / `yaw`. Any other field passes straight to the rig, which is how these work: `tear2` (a tear from the other eye), `clap` (0–1 hands meet in front), `armPh` (the dancing arms' wave), `ember` (0–1 the pipe glows), `rings` (a list of ages in seconds, one smoke ring each), `cloud` (age of a long exhale), `splat` (0–1 an ink splash on his head), `steam` (0–1 angry steam) with `ph` (time, for the steam and the pipe's wisp). Helpers: `hop(τ, start, height)` makes a hop, `breathe(τ, amplitude, period)` a slow sine, `laughMotion(τ, start, calmFrom)` the shaking and bouncing of a laugh.

**Style** (fixed for the whole mood): `style: { … }` on the mood (him) or on a cast member: `lashes: 1` (eyelashes, for her), `flower: 1` (a plum blossom on her head), `glasses: 1` (his friend), `light: 1` (blank out the paper behind the frog so trees, walls or another frog don't show through his pale ink: use it whenever something is drawn behind him).

**More frogs:** `cast: [{ frog: [x, y, scale], style: {…}, keys: [...], extra: τ => ({…}), front: false }]`. Each cast member has its own keyframes and motion, on the same clock; `front: true` draws it in front of him. See `lovely` (his girlfriend) and `friends` (his friend).

**Camera shake:** `cam` may return a third value, an offset `[x, y]` in pixels (see `headwall`).

Ready-made props for `bg` / `fg`: `ranges()` (misty hills), `ground()`, `grass()`, `sun(x, y, r)`, `moon(x, y, r)`, `nightSky()`, `birds(τ)`, `cup(x, y, tp)`, `rain(τ)`, `ripples(τ)`, `leaf(τ, t0, t1)`, `firework(τ, t0, x, y)`, `confetti(τ, t0)`, `burstLines(x, y, k)`, `bubble(x, y, r)`. A new prop is a normal function using the ink engine's `draw(INK(), mk(points, {...}))`; look at `sun` or `leaf` for the pattern. The one red (`RED`) is for props only: a cup, confetti, a ribbon.

**2. The music: add an `elif MOOD == 'proud':` block in `music/score.py`.** Inside it, `T(τ)` turns scene time into video time, `ev('puff')` returns the absolute times of your cues, `END` is the scene length, and these instruments are ready to call:

| Call | Instrument |
|---|---|
| `E(t, 'A4', dur)` / `Es(...)` | erhu (sliding) / erhu, short |
| `Z(...)`, `Zt(...)` | đàn tranh plucked / tremolo (guzheng sound) |
| `Pi(...)`, `Q(...)`, `Hm(...)` | pipa, guqin, guqin harmonic |
| `MB(...)`, `Gl(...)` | music box, glockenspiel |
| `Bz(...)`, `Cel(...)`, `X(...)` | cello pizzicato, cello drone, xiao |
| `Hit('woodblock', t, 'a')` | percussion: `woodblock`, `frame_drum`, `gran_cassa`, `gong2`, `clash`, `timpani`… |
| `drip(t)`, `air(t)` | an ink drip, a breath of air |
| `cut(t0, t1)` | silences the music between two times (a literal silence) |

Notes use the series' F gong pentatonic (F G A C D) or, for sad moods, D yu (D F G A C). Copy the block of the closest existing mood and change it. Lock the key actions to your `ev` cues: a hit on the frame where something happens is what makes the music feel composed. If your mood is slow or sad, add its name to the `SLOW` / `MINOR` lists near the top of `score.py`: that sets the tempo and mode of the writing-time music.

**3. Make it visible to the scripts.** Add the mood's name in these places: the `for m in …` lists at the end of `previews.sh` (the montage and the sheet), its default mood list, and the `--moods` text in `make.sh`; then add a row to the table above. Render it with:

```powershell
.\previews proud
```

Open `previews/proud.mp4` and listen. Adjust and re-run: it takes about a minute.

### Other changes

| I want… | Change |
|---|---|
| a new language | `main.js`: the `LANG` / `RTL` lines near the top (`ar` is right to left; `fr` and `en` left to right; anything else counts as `fr`). Amiri covers Latin letters; for other scripts load another open-licence font in `index.html` and `FONT`. For a voice in it, add a line to `VOICES` in `music/voice.py` |
| slower or faster writing | the timeline block in `main.js` (`const d = …`): the seconds per character of the hand's writing, and the gaps between lines |
| a longer or shorter scene | the mood's `dur`, and move its `keys`, `ev` and music accordingly |
| the frog somewhere else | the mood's `frog: [x, y, scale]` and `cam` pivot |
| a new face (e.g. angry, in love) | a new `keys` entry: `slant` negative gives angry brows; a smile with `look` up gives dreamy |
| no text, only the frog | not supported yet; the previews are exactly that (`?preview=<mood>`) and could be offered as a mode |

### Check list before you trust a new mood

1. `.\previews <mood>` renders without an error.
2. Look at `previews/sheet.jpg`: face readable, nothing outside the frame.
3. Listen to the preview: the loudness line printed at the end should be about −14 LUFS.
4. Build one real video with it: `.\make examples\<your example>.json`.

Requirements: the Lemo-Opuscar library at `/c/Users/msi/lemo-opuscar` (or set `LIB`), Node, ffmpeg 7+, its Python venv. Third-party assets and their licences are in `CREDITS`; you are responsible for the texts and materials you put in your videos.
