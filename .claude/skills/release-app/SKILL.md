---
name: release-app
description: Prepare a FroggyQuotes release for Google Play (signed app bundle, version bump, store listing assets). Use when asked to publish, release, sign, or upload the app to the Play Store.
---

# Release FroggyQuotes on Google Play

Ask the user before anything outward-facing (uploading, publishing). Never commit a keystore or its passwords.

## 1. Version

In `froggyquotes/android/app/build.gradle.kts`: increase `versionCode` (integer, +1 every upload) and set `versionName` (e.g. `1.1`).

## 2. Signing key (first release only)

The user creates it and keeps it safe (every future update must be signed with it):

```powershell
keytool -genkeypair -v -keystore froggyquotes-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias froggyquotes
```

Keep the `.jks` outside the repo (it is git-ignored anyway). Pass the passwords through environment variables or `~/.gradle/gradle.properties`, never in the repo. Add to `app/build.gradle.kts`:

```kotlin
android {
    signingConfigs {
        create("release") {
            storeFile = file(System.getenv("FQ_KEYSTORE") ?: "missing.jks")
            storePassword = System.getenv("FQ_KEYSTORE_PASSWORD")
            keyAlias = "froggyquotes"
            keyPassword = System.getenv("FQ_KEY_PASSWORD")
        }
    }
    buildTypes { release { signingConfig = signingConfigs.getByName("release") } }
}
```

## 3. Build the bundle

```powershell
.\gradlew.bat bundleRelease
```

Output: `app\build\outputs\bundle\release\app-release.aab` (upload this to Play; Play App Signing is recommended).

## 4. Store listing

- Icon 512×512: `froggyquotes/branding/playstore_icon_512.png`; feature graphic 1024×500: `froggyquotes/branding/feature_graphic_1024x500.png` (both drawn by the project's engine; to redraw: `sh build-assets.sh nomoods`).
- Screenshots: take them on a phone (form, rendering, result).
- Data safety: the app collects and shares no data, needs no account; it uses INTERNET only for the WebView to load the app's own local pages; videos stay on the device unless the user shares them.
- Credits/licences: `froggyquotes/CREDITS.md` (MIT notices are shipped inside the app in `assets/web/LICENSE-*.txt`).

## 5. Before uploading

Full test on at least one real phone (see `build-android`), and a final check that no reference images, episodes or keys are in the repo or the bundle.
