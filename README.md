# FroggyQuotes

Short vertical videos of quotes, in Chinese ink-wash style, starring an original ink frog.
An ink hand writes the quote (Arabic, French or English), the text lifts to the top like a painting's inscription,
and the frog acts out a mood below it (happy, sad, laughing, facepalm, dancing… 18 moods), with music composed for the mood
and, optionally, a voice reading the text.

![The moods](frog-template/previews/sheet.jpg)

The repository has two halves:

| Folder | What it is | Runs on |
|---|---|---|
| [`frog-template/`](frog-template/) | The **generator**: the ink engine, the frog rig, the 18 moods, the music composer, the PC voice. `make` turns a small JSON file into an MP4. Source of truth for everything visual and musical. | Windows / macOS / Linux PC |
| [`froggyquotes/`](froggyquotes/) | **FroggyQuotes**, the Android app: the same engine running inside the phone, pre-composed music, the phone's own voices, sharing to TikTok, YouTube, Instagram and Facebook. | Android 10+ (built on a PC) |

The app's engine and audio are **generated from the template** by `froggyquotes/build-assets.sh`. Change the template, then rebuild the app's assets.

## Quick start

**Make a video on the PC** (needs the [Lemo-Opuscar](https://github.com/lemomo-ai/lemo-opuscar) library installed at `~/lemo-opuscar`, Node 20+, ffmpeg 7+, Python venv; see [`frog-template/README.md`](frog-template/README.md)):

```powershell
cd frog-template
```

```powershell
.\make examples\fr-bonheur-happy.json
```

The video lands in `frog-template/videos/fr-bonheur-happy/`.

**Build the Android app** (Android SDK, Java 17; Gradle comes with the wrapper; see [`froggyquotes/README.md`](froggyquotes/README.md)):

```powershell
cd froggyquotes\android
```

```powershell
.\gradlew.bat assembleDebug
```

Install `froggyquotes/android/app/build/outputs/apk/debug/app-debug.apk` on a phone.

## Documentation

| For | Read |
|---|---|
| Anyone new, human or AI | [`AGENTS.md`](AGENTS.md): architecture, commands, conventions, recipes, pitfalls |
| How it fits together in depth | [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) |
| Making videos, the moods, the JSON format, extending the template | [`frog-template/README.md`](frog-template/README.md) |
| The Android app: install, build, publish | [`froggyquotes/README.md`](froggyquotes/README.md) |
| Step-by-step agent procedures (make a video, add a mood, sync the app, build the APK, release) | [`.claude/skills/`](.claude/skills/) |

## Licences

All shipped material is original or freely licensed (MIT code, OFL font, CC0 instrument samples, music composed by this project).
Details: [`froggyquotes/CREDITS.md`](froggyquotes/CREDITS.md) and [`frog-template/CREDITS`](frog-template/CREDITS).
The frog is an original design; it is not, and must not become, a copy of any existing character.
