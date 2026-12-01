# AGENTS.md — onboarding for AI agents (and humans)

Read this first. It tells you what the project is, where everything lives, how to run it, the rules that keep the series consistent, and the traps already found. Step-by-step procedures for common jobs are in [`.claude/skills/`](.claude/skills/) (plain Markdown: any agent can follow them).

## 1. What this project is

FroggyQuotes makes 9:16 videos (1080×1920, 24 fps, about 15–30 s) of a quote:

1. an **ink hand writes** the text on rice paper (Arabic right to left, French/English left to right);
2. the text **lifts to the top** as the painting's inscription;
3. the scene **blooms** in ink below it, and the **frog acts out a mood** (18 of them);
4. sound: music **composed for the mood** (Chinese-instrument palette), or the text **read aloud** with no music under the voice and the mood music after it.

Two deliverables share one engine:

- **`frog-template/`** — the PC generator. `make` + a JSON file → an MP4. Source of truth.
- **`froggyquotes/`** — the Android app. The same engine runs in a WebView on the phone, with pre-rendered music and the phone's text-to-speech. Its engine/audio/thumbnails/icons are **generated** from the template by `build-assets.sh`.

## 2. Repository map

```
frog-template/
  engine/main.js        THE engine page: text layout + timing, ink hand, frog rig, props, MOODS (18), camera, render(t)
  engine/ink.js         brush engine (strokes, bristles, blots, masses)          ┐ from Lemo-Opuscar (MIT);
  engine/comp.js        WebGL rice-paper compositor (bleed, paper, bloom)         ┘ don't modify unless necessary
  engine/build.sh       per-video build: events → voice → events → score → readcheck → render → mux → poster
  engine/index.html     page shell (canvas 1080×1920, Amiri font)
  music/score.py        the composer: writing-time music + one cue per mood + mix/leveller (reads events.json)
  music/voice.py        optional PC voice (ar/fr: Microsoft edge-tts online; en: Kokoro offline)
  make.sh / make.cmd    make a video from a config (make.cmd = Windows launcher that finds Git Bash)
  previews.sh / .cmd    render a short preview of each mood (scene only) + sheet.jpg
  examples/*.json       sample configs
  README.md             user guide: JSON format, moods table, voice, how to extend (very detailed)
froggyquotes/
  android/              Android project (Kotlin, Views, Material). Package app.froggyquotes
    app/src/main/java/app/froggyquotes/
      MainActivity.kt   the form: language, quote, author, mood grid, voice switch
      MoodAdapter.kt    mood grid (thumbnails from assets/thumbs)
      Moods.kt          the mood id list (must match MOODS in main.js)
      RenderActivity.kt WebView host; layout pass → TTS → render pass; receives chunks; calls Mp4Audio
      AssetClient.kt    serves assets/web/* + video.json + voice/* to the WebView at https://appassets.androidplatform.net/web/
      VoiceMaker.kt     phone TextToSpeech → voice/<i>.wav + dur.json
      Mp4Audio.kt       PCM → AAC (MediaCodec) + video-only MP4 → final MP4 (MediaMuxer)
      ResultActivity.kt preview, share to TikTok/YouTube/Instagram/Facebook, save to gallery
    app/src/main/assets/web/   GENERATED (except it's committed so the app builds without the PC toolchain)
    app/src/main/res/          layouts, strings (values = en, values-fr, values-ar), icons (generated mipmaps)
  web/index.html, web/app.js   the app's page and driver (source; copied into assets/web)
  build-assets.sh       template → app assets (engine copy, mood music, beds, thumbnails, icons)
  tools/                make_beds.py, make_icons.py, test_web.mjs (desktop test of the app pipeline), test_fr.json
  branding/             logo, Play Store icon, feature graphic (drawn by the engine, ?icon=1)
docs/ARCHITECTURE.md    deeper explanation of the timeline, rig, moods, score and app pipeline
.claude/skills/         procedures: make-video, add-mood, sync-app-assets, build-android, release-app
```

## 3. Environment

Developed on Windows 11. Two shells matter:

- **PowerShell**: `bash`/`sh` are *not* on PATH. Use `.\make …`, `.\previews …` (the `.cmd` launchers find Git Bash) and `.\gradlew.bat …`.
- **Git Bash**: `sh make.sh …`, `sh previews.sh …`, `sh build-assets.sh …`.

External dependency (not in this repo): **Lemo-Opuscar** at `~/lemo-opuscar` (`$LIB`; scripts default to `$HOME/lemo-opuscar`). It provides the headless-Chrome render tools (`core/render/*.mjs`), the Python venv (`$LIB/.venv`), the sampler + CC0 sample libraries, the physical-modelling plucks, `mux.sh` (−14 LUFS), Kokoro and edge-tts wrappers. Install: `git clone https://github.com/lemomo-ai/lemo-opuscar ~/lemo-opuscar` then its setup (`sh plugin/skills/lemo-opuscar/scripts/setup.sh deps voice music`). Also needed: Node 20+, ffmpeg 7+, Python 3.11+.

Android: SDK in `%LOCALAPPDATA%\Android\Sdk` (platform 36, build-tools 36), Java 17, Gradle 9.3.1 via wrapper, AGP 8.12.0, Kotlin 2.1.20. Create `froggyquotes/android/local.properties` with `sdk.dir=…` (not committed).

## 4. Commands

| Task | Command (from the folder shown) |
|---|---|
| Make a video | `frog-template> .\make examples\fr-bonheur-happy.json` |
| List moods / help | `.\make --moods` · `.\make --help` |
| Render mood previews | `frog-template> .\previews` or `.\previews sad happy` |
| Rebuild one video folder | `sh frog-template/videos/<name>/build.sh` |
| Sync the app from the template | `froggyquotes$ sh build-assets.sh` (all) · `sh build-assets.sh web` (engine only, seconds) · `sh build-assets.sh nomoods` (skip the 18 mood soundtracks) |
| Test the app pipeline on the PC | `froggyquotes$ node tools/test_web.mjs tools/test_fr.json tools/test_out [voice_dir]` |
| Build the APK | `froggyquotes\android> .\gradlew.bat assembleDebug` → `app/build/outputs/apk/debug/app-debug.apk` |
| Install on a phone | `adb install -r app-debug.apk` (adb is in the SDK's `platform-tools`) |

Approximate times: a PC video 1–3 min; previews ~1 min per mood; full `build-assets.sh` ~25 min (18 soundtracks + 3 long beds); APK build <1 min after the first.

## 5. The video config (`video.json`)

```json
{ "lang": "ar", "lines": ["…", "…"], "author": "الشافعي", "mood": "sad", "voice": "ar" }
```

- `lang`: `ar` (RTL), `fr`, `en` (LTR). Anything else counts as `fr`.
- `lines`: one entry per line; `\n` inside an entry also breaks. Or `text`: wrapped automatically (`\n` forces a break).
- `author`: optional, smaller, after a pause. `mood`: one of the 18 ids (default `happy`).
- `voice` (PC only): `ar` → edge-tts `ar-SA-HamedNeural`, `fr` → `fr-FR-RemyMultilingualNeural`, `en` → Kokoro `bm_george`. With a voice: no music under the text, mood music in the scene. Missing/other → music only.
- In the app, the form builds this config; the voice is the phone's TTS.

## 6. Rules of the series (keep them)

- **Look**: Chinese ink wash on warm rice paper; five ink tones; **one red only** (vermilion `#B02E22`) per film, for a prop (cup, ribbon, hearts, confetti, pipe ember). No other colours.
- **The frog**: the series' original design (pale ink mass, heavy lids, thick flat lips, eye domes). Never turn it into, or trace, any existing character (the meme frog that inspired the series is copyrighted; its reference image is deliberately kept out of the repo).
- **Type**: Amiri Bold (OFL) for every language, written by the ink hand, then lifted. No subtitles, logos or watermarks in the films.
- **Music**: Chinese palette (guqin, pipa, erhu, đàn tranh, xiao, woodblock, frame drum, gongs); F gong pentatonic for bright/calm moods, D yu for sad/lonely. Composed, metered cues locked to the mood's events. Loudness about −14 LUFS.
- **Assets**: only CC0 / OFL / MIT (or our own). Record every third-party asset in the CREDITS files.
- **Text fidelity**: never alter the user's quote (diacritics included). Line splitting only.

## 7. How the pieces connect (short version; full in docs/ARCHITECTURE.md)

1. `main.js` reads `video.json` (and `voice/dur.json` if present), lays out the rows, computes the **timeline** (each row's write time, lift, bloom, scene start `S0`), and exposes `window.DUR`, `window.EV` (events), `window.render(t)`, `window.TEXTS`.
2. The **scene** is `MOODS[mood]`: `dur`, `frog: [x, y, scale]`, `keys` (expression keyframes in scene time τ = t − S0), `extra(τ)` (motion), `bg`/`fg` (props), `cam(τ)`, `cast` (other frogs), `style`, `ev` (sound cues).
3. PC: `build.sh` exports events (`events.mjs`), runs `voice.py`, exports again (lines now as long as their speech), runs `score.py` (music from the events), renders frames in headless Chrome, muxes with loudnorm.
4. App: `RenderActivity` loads `index.html?phase=layout` (if voice) → `VoiceMaker` → `?phase=render`; `app.js` mixes the pre-rendered audio to `EV`, renders every frame with WebCodecs H.264 + mp4-muxer, streams both to Kotlin, `Mp4Audio` writes the final MP4.

## 8. Recipes

- **Add a mood** → `.claude/skills/add-mood/SKILL.md` (engine entry + score block + script lists + README + app id/strings + app assets).
- **Change music** → edit the mood's block in `frog-template/music/score.py`, `.\previews <mood>`, then `sh build-assets.sh` for the app.
- **Change the frog/rig** → `frogRig()` in `main.js` (all moods use it); check `.\previews` for every mood.
- **Change the app's UI text** → `res/values*/strings.xml` (three languages; keep keys identical).
- **Change a PC voice** → `VOICES` in `frog-template/music/voice.py`.
- **Publish the app** → `.claude/skills/release-app/SKILL.md`.

## 9. Verification checklist (run before calling work done)

1. `.\previews <mood>` (or a `.\make` build) completes; the build prints `I: about -14 LUFS`; look at `previews/sheet.jpg` / a contact sheet of frames.
2. For text changes: `readcheck` lines all `OK`; Arabic diacritics intact; RTL/LTR correct.
3. After template changes that affect the app: `sh build-assets.sh` (or `web`), then `node tools/test_web.mjs …` passes and the merged test MP4 looks right, then `.\gradlew.bat assembleDebug` succeeds.
4. Never commit generated videos, previews' work files, APKs, `local.properties`, or anything outside the allow-list in `.gitignore`.

## 10. Known pitfalls

- **Don't edit a shell script while it runs** (`build-assets.sh` especially): `sh` reads scripts incrementally and executes garbage after the edit.
- `mux.sh`'s loudnorm can miss −14 LUFS when a mix's loudness range is wide (>11 LU); `score.py` has a leveller to prevent this. Don't remove it.
- Expression `lid` can be a number or `[left, right]`; `exprFrom` normalises it. New numeric expression keys must be added to `D` (defaults) to be keyframable; other `extra()` fields pass straight through.
- Frogs are translucent ink: anything drawn behind shows through. Use `style: { light: 1 }` when a frog stands in front of props or another frog.
- Android resource names must be lowercase (`mood_laughvs` for the id `laughVs`).
- WebView needs the INTERNET permission even for the app's own intercepted pages; the app is otherwise offline.
- The app needs WebCodecs H.264 encoding (Android System WebView/Chrome ≥ 94). `app.js` falls back to 720×1280 if 1080×1920 isn't supported.
- edge-tts voices (PC) are an online Microsoft service with unclear commercial terms; the app deliberately uses the phone's TTS instead.
- Kotlin side (TTS, merge, share) has been compiled but, as of the first version, **not yet run on a real phone**; test there before trusting it.

## 11. Conventions for changes

- Keep the template the single source of truth; never hand-edit `froggyquotes/android/app/src/main/assets/web/main.js|ink.js|comp.js|lib.js` (regenerate with `build-assets.sh web`). `app.js`/`index.html` are edited in `froggyquotes/web/`.
- Comment code the way the existing files do: say *why* and what a value means, briefly.
- Commits: small and descriptive. Don't commit secrets or keystores.
