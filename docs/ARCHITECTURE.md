# Architecture

How a quote becomes a video, on the PC and on the phone. Read [`AGENTS.md`](../AGENTS.md) first for the map and the commands.

## 1. The engine page (`frog-template/engine/main.js`)

A single ES module that draws frame *t* deterministically (no state carried between frames, so any frame can be rendered alone, by any worker). It exposes:

| Global | Meaning |
|---|---|
| `window.DUR` | film length in seconds |
| `window.EV` | events for the sound: `[{t, type, …}]` |
| `window.render(t)` | draws frame *t* into the 1080×1920 canvas |
| `window.TEXTS(t)` | the text boxes visible at *t* (for the reading-time check) |
| `window.READY` | set when fonts and data are loaded |

Query parameters: `?preview=<mood>` (scene only, no text; used for previews and the app's mood music), `?icon=1` (the app logo), `?content=<file>` (another config).

### Inputs

- `video.json` (fetched relative to the page): `lang`, `lines` or `text`, `author`, `mood`.
- `voice/dur.json` (optional): `{ "<row index>": seconds }`, the spoken length of each row.

### Layout and timeline

1. Rows: `lines` (split on `\n`) or `text` (split on `\n`, then word-wrapped at 930 px × 1.15 tolerance). Font: Amiri Bold, 86 px (ar) / 82 px (fr, en), shrunk so the widest row fits 930 px (and further if more than 6 rows). Line height 1.8 (ar) / 1.45 (Latin). The author row is 62 % size after a gap.
2. Writing time per row: `clamp(0.55 + 0.085·chars, 1.1, 3.4)` s for Arabic, `clamp(0.45 + 0.065·chars, 1.1, 3.4)` for Latin; author `clamp(0.35 + 0.05·chars, 0.6, 1.2)`. With a voice: `max(that, spoken + 0.3)`. Rows start at 0.45 s, 0.28 s apart.
3. `LIFT = max(end of writing + 0.8, 0.45 + chars / (11 ar | 14 latin) + 1.2)`: the text has been readable long enough.
4. `MOVE = [LIFT, LIFT + 0.7]` (the text scales to ≤ 0.8 and moves to the top), `BLOOM = [LIFT + 0.5, LIFT + 1.7]` (the scene spreads in an ink bloom from below the frog), `S0 = BLOOM end − 0.2` (scene clock τ = t − S0 starts), `DUR = S0 + mood.dur`.
5. `EV`: `line`/`author` (`t`, `t1`, `n` chars, `i` row index, `text`), `lift`, `bloom`, `scene` (`mood`, `lang`), then the mood's own cues (`[τ, type]` converted to absolute time).

### Drawing

- Two layer sets (`A`, `B`), each with three canvases (wet ink, dry ink, colour). `comp.js` composites them in WebGL onto procedural rice paper (bleed, edge pigment, grain, vignette); during the bloom `B` is revealed over `A`.
- `withM(m, fn)` composes every `setTransform` inside `fn` with `m = [scale, tx, ty]`; `place(x, y, s)` maps the frog's design space (face centre at 540, 1170 in a 1080×1920 sheet) to the screen. Cameras are `[z, P(, offset)]`: zoom about point P, optional shake offset.
- **The writing hand** follows the writing front (`tipAt`), reveals the row through a moving mask (RTL or LTR), on twos (12 fps).
- **`frogRig(e)`**: the frog from an expression object. Head turn (`yaw`, 2.5-D: features sit on an ellipsoid), `tilt`, `droop`, lids `[l, r]`, `slant`, `frown` (negative = smile), `skew`, `open`, `look`, `pup`; extras: tears (`tear`, `tear2`), `sweat`, `blush`, `wrinkle`, `lashes`, `glasses`, `flower`, feet (`walk` phase), hands (`palm`/`drag`, `hold`, `belly`, `point`, `raise`/`clap`/`armPh`, `pipe`/`pipeOut`), smoke (`rings`, `cloud`, `ember`), `splat`, `steam`, and `light` (blank out what's behind him). Hands are drawn solid (the paper under them is cleared first).
- **Props** (`ranges`, `ground`, `sun`, `moon`, `rain`, `firework`, `confetti`, `hearts`, `wallProp`, `cracks`, `tree`, `bubble`, `sparkle`, `inkDrop`, …) are plain functions in world space using the brush engine.

### Moods

`MOODS[id] = { dur, frog: [x, y, s], keys, extra, bg, fg, cam, ev, cast?, style? }`

- `keys`: `[[τ, partialExpression], …]`, eased (in-out cubic) between keys, evaluated on twos. Missing fields fall back to `D` (defaults).
- `extra(τ)`: adds `tilt`, `droop`, `yaw`; sets `dx`, `dy`, `shake`, `blink`, and anything else the rig reads (passed through).
- `cast`: other frogs `{ frog, keys, extra, style, front }` on the same clock.
- `ev`: `[[τ, name], …]` → `EV` cues the score uses.

## 2. The composer (`frog-template/music/score.py`)

`python score.py <events.json> <out.wav> [voice_dir]` (run with `$LIB/.venv` Python, `LIB` set).

1. **Writing music** (if there are lines): tempo/mode from the mood (bright F gong 84 bpm; calm F gong 66 bpm: peaceful, sleepy, lovely; minor D yu 66 bpm: sad, lonely). Đàn tranh arpeggios over guqin roots; an erhu phrase per written line (contour rises/falls, the last line comes home); pen scratch (effects bus); a glissando at the lift and a small gong at the bloom. Kept apart as `MUS_TEXT`.
2. **The mood's cue**: one `if/elif MOOD == …` block per mood, scheduled from `T(τ)` and the mood's events (`ev('name')`), using the instrument helpers (`E` erhu, `Z` đàn tranh, `Pi` pipa, `Q` guqin, `Hm` harmonic, `X` xiao, `MB` music box, `Bz` cello pizz, `Gl` glockenspiel, `Hit` percussion, `cut` for silences).
3. **Mix**: with a voice (`voice_dir/dur.json`), `MUS_TEXT` is dropped, the voice is compressed and placed at each row's start, effects go down 3 dB; the scene keeps its music. Room reverb on the music, then a slow **leveller** (keeps the loudness range low so the final loudnorm lands on −14 LUFS), a compressor and a limiter.
4. `FQ_MUSIC_ONLY=1` (env) zeroes the effects bus: used to render the app's music beds.

## 3. The PC build (`frog-template/engine/build.sh`)

events (layout) → `voice.py` (if `voice` is ar/fr/en: per-row WAVs + `dur.json`; else removes `voice/`) → events again (rows now fit their speech) → `score.py` → `readcheck` → frames in headless Chrome (`video.mjs`, 3 workers) → `mux.sh` (AAC, two-pass loudnorm −14 LUFS, light grain) → poster. All `core/render/*` tools come from Lemo-Opuscar.

## 4. The app (`froggyquotes/`)

### What ships in the APK

`assets/web/`: `main.js`, `ink.js`, `comp.js`, `lib.js` (copied from the template/library, import paths made local), `index.html`, `app.js`, `mp4-muxer.mjs`, the Amiri font, licence notices, and `audio/`:

| File | Made from |
|---|---|
| `scene_<mood>.m4a` (18) | the mood's preview soundtrack (`score.py` on `?preview=<mood>` events), from the scene's first frame |
| `bed_bright|calm|minor.m4a` | 36 s of writing music (`FQ_MUSIC_ONLY`), cut at the lift |
| `lift_bright|calm|minor.m4a` | the lift glissando and gong |
| `scratch.m4a` | pen on paper, 6 s |

`assets/thumbs/<mood>.webp` for the picker; launcher icons and the logo in `res/`. All produced by `build-assets.sh`.

### Making a video on the phone

1. `MainActivity` builds the config: `{lang, text: lines joined with "\n", author?, mood}` (+ a voice flag).
2. `RenderActivity` loads `https://appassets.androidplatform.net/web/index.html` in a WebView; `AssetClient` answers every request from the APK (`web/*`), from memory (`web/video.json`) or from the cache (`web/voice/*`). Nothing is downloaded.
3. With voice: `?phase=layout` → `app.js` calls `Android.onLayout(rows)` → `VoiceMaker` (Android `TextToSpeech.synthesizeToFile`, locale ar / fr / en-GB, rate 0.92) writes `voice/<i>.wav` and `dur.json` → `?phase=render`. If the phone lacks the language, the app continues with music.
4. `?phase=render` (`app.js`):
   - **Audio**: `OfflineAudioContext` (48 kHz stereo) schedules the bed (not under a voice), the lift, pen scratch under each row, the voice rows (own compressor), the mood's scene stem at `S0`; then levels to ≈ −14 LUFS with a soft clip → 16-bit PCM.
   - **Video**: for each frame `render(i/24)`, `new VideoFrame(canvas)` → `VideoEncoder` (H.264: `avc1.640028` 1080×1920, falling back to Main/Baseline, then 720×1280 through an OffscreenCanvas) → `mp4-muxer` (fast-start).
   - Both are streamed to Kotlin in 512 KB base64 chunks.
5. `Mp4Audio.merge`: PCM → AAC-LC 192 kb/s (`MediaCodec`), then `MediaMuxer` writes the video track (copied from the WebView's MP4 via `MediaExtractor`) and the audio track into `files/videos/FroggyQuotes_<date>.mp4` (the last ten are kept).
6. `ResultActivity`: loops the video; buttons send `ACTION_SEND video/mp4` (FileProvider URI) to TikTok (`com.zhiliaoapp.musically`, `com.ss.android.ugc.trill`), YouTube, Instagram, Facebook, or the share sheet; "Save to gallery" writes to `Movies/FroggyQuotes` through MediaStore.

### JavaScript ↔ Android bridge (`window.Android`)

| Method | When |
|---|---|
| `onLayout(json)` | layout phase: `[{i, text}]` rows |
| `onProgress(fraction)` | every few frames |
| `onStatus(text)` | stage changes (`audio`, `video …`, `saving`) |
| `onAudioChunk(base64)`, `onAudioDone(sampleRate, channels)` | PCM soundtrack |
| `onVideoChunk(base64)`, `onVideoDone()` | video-only MP4; triggers the merge |
| `onError(message)` | any failure (shown in a dialog) |

Without `window.Android` (the desktop test, `tools/test_web.mjs`), `app.js` leaves its results in `window.FQ_RESULT`.
