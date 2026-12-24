# LMC Kiosk Android

The Android campus directions and information app for Lake Michigan College: the directory, maps, programs and events on phones and tablets, with directions from wherever you are.

The app shares base screens, directory, map and event data with [kyleleroykelly/todd-center-kiosk](https://github.com/kyleleroykelly/todd-center-kiosk). **Android-specific screens and behavior live here in `app-web/`**; assembly installs them into the kiosk's conditional `app/` loading paths. The board and web browsers never load them. Make app-only changes in this repository, not the kiosk repository.

**Forking, or building from another copy of the kiosk (such as jmbenak-lmc's)?** Read [docs/notes-for-upstream-and-forks.md](docs/notes-for-upstream-and-forks.md) first.

## Getting a test build on a phone

You don't need Android Studio, Java or anything else on your computer. GitHub builds the app.

1. Every push to `dev` builds a test APK from the kiosk's `kyle_dev` branch. Every push to Android `main` builds from a pinned, tested app-compatible kiosk commit (currently `9ef31c5`). This keeps the Android release independent of the separate kiosk repository's `main`.
2. After a change in the **kiosk** repository, start a build here by hand: **Actions > Android test APK > Run workflow**. Pick `dev` or `main`, and optionally a kiosk branch or commit. Leaving the input blank uses the branch's default from step 1. To promote a new kiosk revision to Android `main` permanently, update the pinned commit in the workflow after testing it.
3. The APK appears on this repository's **Releases** page as `dev-build` (or `main-build`), with the same link each time. On the phone or tablet, open that page, download `lmc-directions-dev.apk` or `lmc-directions-main.apk`, and allow the browser to install apps when asked. Each new build installs over the last.
4. The footer shows the kiosk version and the app build, for example `v2.20.0 · app 0.3.0-dev`.

Each build first opens every main screen at phone and tablet sizes and checks the board is unchanged (`npm test`). Its screenshots are attached to the build run as `screenshots`.

## Files

| File | What it is |
|---|---|
| `.github/workflows/android-apk.yml` | The build: kiosk checkout, screen check, APK, Releases page |
| `tools/assemble.mjs` | Copies shared kiosk content and installs this repo's app-web overlay into `www/app/` |
| `app-web/` | Android-only layouts, navigation, program links, live data and location settings |
| `tools/smoke-test.mjs` | The screen check |
| `capacitor.config.json` | App name and app ID (`edu.lakemichigancollege.toddcenter`). The ID is a placeholder until the first Play Store upload, after which it can never change |
| `android/` | The Android project (Capacitor). The launcher icon and the native launch introduction use the supplied One LMC campaign artwork; `LmcActionsPlugin.java` opens the phone's calendar and share sheet |
| `android/keystores/debug.p12` | A test-only signing key (password `android`), committed so every build installs over the last. Never use it for the Play Store |

## Campus-wide app navigation

- The launcher name is **LMC Directions** and the home banner is **LMC - Directions and Information**. No building is selected at launch. The app ID and signing key are unchanged so this installs over previous test builds.
- **Buildings & maps** is one list: the Benton Harbor campus overview, building floor plans, and other LMC locations, even without plans.
- **Search** on Home covers people, offices, rooms and buildings. **Saved & recent** places stay on the phone.
- Events can be shared or added to the phone's calendar.
- The app opens from the copy of the directory and events on the phone and updates in the background, including when you come back to it.
- People, offices and search cover LMC without prioritizing Todd Center. Restrooms and elevators remain searchable where recorded.
- Directions use the selected building entrance and the device's actual location when permitted. With no location, Google Maps chooses the travel mode. A Todd Center floor-plan star labels the main lobby, not the user's location.
- Programs stay embedded; QR prompts are replaced with direct program-page links. Application, advisor, catalog, PDF, phone and email actions work on the device.

See [app-web/README.md](app-web/README.md) for the shared-code contract.

## Android launch introduction

On a fresh launch, Android's standard app-icon splash hands off to a silent One
LMC animation of about two and a half seconds: the blue swirls complete one
revolution around the stationary red-and-white wave mark, then the original
stacked One LMC wordmark fades in. The held frame is the exact supplied campaign
artwork (`android/app/src/main/res/drawable-nodpi/one_lmc_launch.webp`).

The emblem then glides to the left of the app's title bar, shrinking as it goes,
while the wordmark and the white background dissolve into the app. It lands
exactly on the title bar's own emblem (`app-web/one-lmc-emblem.webp`, the same
crop of the artwork), which stays there as the app's branding. The intro asks the
page where that emblem is (`appEmblemTarget()` in `app-web/app.js`); if the page
isn't ready in time, the intro fades out instead, as before.

The WebView loads concurrently; a tap skips the intro, and it is omitted for
disabled system animations or touch-exploration accessibility. It does not replay
on warm resume, and the website and physical Clevertouch board are unchanged.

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
