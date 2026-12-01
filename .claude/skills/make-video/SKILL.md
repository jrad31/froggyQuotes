---
name: make-video
description: Make a FroggyQuotes video on the PC from a quote (Arabic, French or English) with one of the frog's moods, optionally read aloud. Use when asked to "make a video", "create a short for this quote", "use mood X", or to rebuild an existing video.
---

# Make a video with the frog template

## 1. Write the config

Create `frog-template/examples/<name>.json` (lowercase name, hyphens; it becomes the output folder):

```json
{ "lang": "ar", "lines": ["first line", "second line"], "author": "optional", "mood": "sad", "voice": "ar" }
```

- `lang`: `ar` | `fr` | `en`. Use `lines` when the user gave line breaks (one entry per line, or `\n` inside a string); use `text` for one paragraph to be wrapped.
- **Copy the quote exactly** (diacritics, punctuation). Only split it into lines; if splitting a poem at its hemistichs, drop only the separating commas and say so.
- `mood`: `frog-template> .\make --moods` lists the 18 ids. Pick what fits the quote, or what the user asked.
- `voice`: only if asked (`ar`/`fr`/`en`; ar/fr need internet). Otherwise omit it (music only).

## 2. Build

PowerShell, in `frog-template`:

```powershell
.\make examples\<name>.json
```

(Git Bash: `sh make.sh examples/<name>.json`.) Takes 1–3 minutes; run it in the background for long texts.

## 3. Check

- The log: every `readcheck` line `OK`; `I:` about −14 LUFS; `done: …/videos/<name>/<name>.mp4`.
- Look at frames: `ffmpeg -i videos/<name>/<name>.mp4 -vf "fps=1,scale=180:-1,tile=10x2" -frames:v 1 sheet.jpg`, then view it. Text readable, nothing cut off, the mood plays.
- With a voice: `voice: <lang> (<voice>) read N line(s)` in the log.

## 4. Deliver

Give the path `frog-template/videos/<name>/<name>.mp4` (and `poster.jpg`). Mention anything unverified (you can't hear the audio).

To change and rebuild: edit `videos/<name>/video.json`, run `sh videos/<name>/build.sh`, or run `make` again on the example.
