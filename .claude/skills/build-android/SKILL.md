---
name: build-android
description: Build, install and test the FroggyQuotes Android app (debug APK). Use when asked to build the app, produce an APK, install it on a phone, or check that the Android project compiles.
---

# Build the Android app

## Prerequisites (once)

- Android SDK (platform 36, build-tools 36) — on the author's PC in `%LOCALAPPDATA%\Android\Sdk`.
- Java 17. Gradle 9.3.1 comes with the wrapper (first run downloads it if not cached).
- `froggyquotes/android/local.properties` (not committed):

```
sdk.dir=C\:\\Users\\<you>\\AppData\\Local\\Android\\Sdk
```

## Build

PowerShell, in `froggyquotes\android`:

```powershell
.\gradlew.bat assembleDebug
```

Output: `app\build\outputs\apk\debug\app-debug.apk` (about 16 MB). Copy it to `froggyquotes\FroggyQuotes-debug.apk` for easy finding (git-ignored). A failure prints `What went wrong`: fix the cause (Kotlin errors name the file and line).

If the template changed since the last build, first run the `sync-app-assets` skill.

## Install and test on a phone

- Without a cable: send the APK to the phone, open it, allow installs from that source once.
- With USB debugging: `& "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" install -r app\build\outputs\apk\debug\app-debug.apk`
- Logs while it runs: `adb logcat -s Froggy` (the app logs under the tag `Froggy`, including the page's console).

Test on the phone: one video per language (ar, fr, en), with and without "Read it aloud", a two-frog mood (`lovely`), each share button, "Save to gallery". Note the time a video takes.

## Without a phone

The web half can be tested on the PC: `node tools/test_web.mjs tools/test_fr.json tools/test_out` (see `sync-app-assets`). The Kotlin half (voice, AAC merge, sharing) only runs on Android; say clearly when it hasn't been tested on a device.
