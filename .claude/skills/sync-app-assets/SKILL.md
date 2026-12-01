---
name: sync-app-assets
description: Regenerate the Android app's assets (engine copy, mood music, writing beds, thumbnails, logo and icons) from frog-template after the template changed. Use after editing engine/main.js, music/score.py, the rig, a mood, or the logo.
---

# Sync the app with the template

The app ships a **copy** of the engine and **pre-rendered** music. `froggyquotes/build-assets.sh` regenerates them. Never hand-edit `froggyquotes/android/app/src/main/assets/web/{main,ink,comp,lib}.js`.

| What changed | Run (Git Bash, in `froggyquotes/`) | Time |
|---|---|---|
| Only `engine/main.js`, `ink.js`, `comp.js`, or `froggyquotes/web/app.js`/`index.html` | `sh build-assets.sh web` | seconds |
| Writing music, beds, icons, thumbnails, logo (not the per-mood scene music) | `sh build-assets.sh nomoods` | ~5–10 min |
| A mood's scene music, or everything | `sh build-assets.sh` | ~25 min |

Run the long ones in the background. **Don't edit the script while it runs** (sh reads it as it goes).

Needs `LIB` (Lemo-Opuscar, default `~/lemo-opuscar`) and `npm install` once in `froggyquotes/tools` (for `mp4-muxer`).

## Then verify

1. The log ends with `assets done` (or `engine copied` for `web`); `assets/web/audio` has `scene_<mood>.m4a` for every mood, `bed_*`, `lift_*`, `scratch.m4a`; `assets/thumbs` has one `.webp` per mood.
2. Desktop test of the app pipeline (same web code as the phone):

```bash
node tools/test_web.mjs tools/test_fr.json tools/test_out
```

It prints `H.264 … supported: true` and `done in … s`. Merge and inspect: `ffmpeg -i tools/test_out/video_only.mp4 -i tools/test_out/audio.wav -c:v copy -c:a aac -shortest tools/test_out/merged.mp4`, then measure loudness (`-af ebur128`) and look at frames. With a voice: pass a folder of `<i>.wav` + `dur.json` as a third argument.

3. Rebuild the APK (`build-android` skill).
