# LMC Kiosk Android

The Android app for the Todd Center kiosk at Lake Michigan College: the kiosk's directory, maps and events on phones and tablets, with walking directions from wherever you are.

The app is the kiosk itself. This repository holds only the Android shell around it and the build. The screens, and the app's changes to them, live in the kiosk repository ([kyleleroykelly/todd-center-kiosk](https://github.com/kyleleroykelly/todd-center-kiosk), its `app/` folder). The app layer turns itself on only inside the app, so the board and web browsers never see it.

**Forking, or building from another copy of the kiosk (such as jmbenak-lmc's)?** Read [docs/notes-for-upstream-and-forks.md](docs/notes-for-upstream-and-forks.md) first.

## Getting a test build on a phone

You don't need Android Studio, Java or anything else on your computer. GitHub builds the app.

1. Every push to `dev` builds a test APK from the kiosk's `kyle_dev` branch. Every push to Android `main` builds from a pinned, tested app-compatible kiosk commit (currently `9ef31c5`). This keeps the Android release independent of the separate kiosk repository's `main`.
2. After a change in the **kiosk** repository, start a build here by hand: **Actions > Android test APK > Run workflow**. Pick `dev` or `main`, and optionally a kiosk branch or commit. Leaving the input blank uses the branch's default from step 1. To promote a new kiosk revision to Android `main` permanently, update the pinned commit in the workflow after testing it.
3. The APK appears on this repository's **Releases** page as `dev-build` (or `main-build`), with the same link each time. On the phone or tablet, open that page, download `todd-center-dev.apk` or `todd-center-main.apk`, and allow the browser to install apps when asked. Each new build installs over the last.
4. The footer shows the kiosk version and the app build, for example `v2.20.0 · app 0.3.0-dev`.

Each build first opens every main screen at phone and tablet sizes and checks the board is unchanged (`npm test`). Its screenshots are attached to the build run as `screenshots`.

## Files

| File | What it is |
|---|---|
| `.github/workflows/android-apk.yml` | The build: kiosk checkout, screen check, APK, Releases page |
| `tools/assemble.mjs` | Copies the kiosk into `www/`, leaving out the board's start-screen videos and repository files |
| `tools/smoke-test.mjs` | The screen check |
| `capacitor.config.json` | App name and app ID (`edu.lakemichigancollege.toddcenter`). The ID is a placeholder until the first Play Store upload, after which it can never change |
| `android/` | The Android project (Capacitor). The launcher icon comes from the kiosk's `icons/icon-512.png`; the native launch introduction uses the supplied One LMC campaign artwork |
| `android/keystores/debug.p12` | A test-only signing key (password `android`), committed so every build installs over the last. Never use it for the Play Store |

## Android launch introduction

On a fresh launch, Android's standard app-icon splash hands off to a two-second,
silent One LMC animation: the blue swirls complete one revolution around the
stationary red-and-white wave mark, then the original stacked One LMC wordmark
fades in. The settled frame is the exact supplied campaign artwork
(`android/app/src/main/res/drawable-nodpi/one_lmc_launch.webp`). The WebView loads
concurrently; a tap skips the intro, and it is omitted for disabled system
animations or touch-exploration accessibility. It does not replay on warm resume,
and the website and physical Clevertouch board are unchanged.

## Working on it locally (optional)

Needs Node 24 and a checkout of the kiosk next to this one (`../todd-center-kiosk`, or set `KIOSK_DIR`).

```bash
npm ci
```

```bash
npm run assemble
```

```bash
npm test
```

## Not yet

- iOS
- Play Store release signing and listing
- Spanish (the first release is English only)
- Live position inside buildings
