---
name: add-mood
description: Add a new frog mood (animation + music) to the template and the Android app. Use when asked for a new mood/emotion/animation such as "angry", "crying", "frog playing guitar", or a meme reaction.
---

# Add a mood

A mood = a scene in `engine/main.js` + a music cue in `music/score.py` + its name in the scripts, the README and the app. Read `frog-template/README.md` → "Extending it" for every expression key, prop and helper.

## 1. Design it (before code)

Write down, in scene time τ (seconds from the scene's start, 7–9 s total): the frog's beats (2–5 expression changes), the props/set, the camera, the one red prop (if any), and the sound cues (the `ev` list). Reuse props and rig features first; a new rig feature goes into `frogRig()` and must default to off.

## 2. The scene: `frog-template/engine/main.js`

Add an entry to `MOODS` (copy the closest mood):

```js
myMood: {
  dur: 8, frog: [540, 1420, .58],
  ev: [[1.0, 'beat'], [7.2, 'end']],
  keys: [[0, {}], [1.0, { lid: .3, frown: -20 }], [8, { lid: .3, frown: -20 }]],
  extra: τ => ({ droop: breathe(τ, 5, 3) }),
  bg: τ => { ranges(); ground(); },
  fg: (τ, tp, e, F) => {},
  cam: τ => [1 + .05 * eio(seg(τ, 0, 8)), [540, 1350]],
},
```

New keyframable expression fields: add a default to `D`. Use `style: { light: 1 }` if anything is drawn behind the frog. Another frog: `cast: [{ frog, keys, extra, style }]`.

## 3. The music: `frog-template/music/score.py`

Add `elif MOOD == 'myMood':` before the mix section (copy the closest block). Lock hits to `ev('beat')`; use `T(τ)` for scene time; end with a cadence near `ev('end')`. If the mood is slow or sad, add it to `SLOW` / `MINOR` near the top.

## 4. Register the name

- `frog-template/previews.sh`: the three mood lists (default list, montage loop, sheet loop).
- `frog-template/make.sh`: the `--moods` text.
- `frog-template/README.md`: the moods table.
- App: `froggyquotes/android/app/src/main/java/app/froggyquotes/Moods.kt` (`ids`), and `mood_<id in lowercase>` in `res/values/strings.xml`, `values-fr/strings.xml`, `values-ar/strings.xml`; `MOODS` in `froggyquotes/build-assets.sh`; if it is slow/sad, the `BED` map in `froggyquotes/web/app.js`.

## 5. Check

```powershell
.\previews myMood
```

Watch `previews/myMood.mp4` frames (a 0.5 s strip: `ffmpeg -i previews/myMood.mp4 -vf "fps=2,scale=150:-1,tile=16x1" -frames:v 1 strip.jpg`), loudness about −14 LUFS in the log. Fix and re-run until the beats read clearly. Then build one real video with text (`.\make`).

## 6. Update the app

Git Bash, in `froggyquotes`: `sh build-assets.sh` (or render just that mood's soundtrack and thumbnail; see the script), `node tools/test_web.mjs` with a config using the mood, then `.\gradlew.bat assembleDebug`.
