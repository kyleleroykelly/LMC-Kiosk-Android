# Notes for jmbenak-lmc and other forks

This repository builds the Android app for the LMC kiosk. The app is the kiosk web page from [kyleleroykelly/todd-center-kiosk](https://github.com/kyleleroykelly/todd-center-kiosk), which is Kyle Kelly's fork of [jmbenak-lmc/todd-center-kiosk](https://github.com/jmbenak-lmc/todd-center-kiosk), inside an Android shell. These notes are for anyone who forks this repository, builds it from another copy of the kiosk, or points a build or AI assistant at it.

## How the two repositories fit together

- **The kiosk repository** holds the shared HTML, styles, maps, data and native-app loading hooks. The legacy `app/` source is no longer used by this Android build. Keep common directory/calendar/map fixes there; leave app-only behavior here.
- **This repository** owns the Android-only web layer (`app-web/`), the Capacitor Android project, `tools/assemble.mjs` (copies the kiosk into `www/`), `tools/smoke-test.mjs` (opens every main screen at phone and tablet sizes and checks the board is unchanged) and the GitHub Actions build that posts the APK to Releases.

## Building from another copy of the kiosk (for example jmbenak-lmc)

1. In `.github/workflows/android-apk.yml`, change `repository: kyleleroykelly/todd-center-kiosk` to the other copy. The default kiosk refs (`kyle_dev` for Android `dev`, a pinned app-compatible kiosk commit for Android `main`) are in the `KIOSK_REF` line. Replace the pin with a tested commit from your chosen kiosk repository. A manual run can name any compatible branch or commit.
2. That copy must include compatible app-loading hooks (kiosk v2.20.0 or later: the `window.IN_APP` blocks in `index.html`); this build provides the app files itself. Without the hooks, the build stops with a message saying so.
3. For all-campus events, that copy's calendar Actions must also write `events-all.json` and `upcoming-all.json` (kiosk v2.21.0). Without them, the app falls back to Todd Center events.
4. The live data addresses the app reads are in this repository's `app-web/app-data.js` (`APP_DATA_SITES`).

## Things to change in a fork that should be a separate app

- **App ID** `edu.lakemichigancollege.toddcenter` (in `capacitor.config.json`, `android/app/build.gradle` and `android/app/src/main/res/values/strings.xml`, plus the Java package folder `android/app/src/main/java/edu/lakemichigancollege/toddcenter/`). Two builds with the same ID and the same signing key install over each other on a phone. Once an app is uploaded to the Play Store, its ID can never change.
- **Test signing key** `android/keystores/debug.p12` (password `android`) is committed on purpose so test builds install over each other. It's for test builds only, never the Play Store. A fork can keep it or make its own with `keytool`.
- **Release tags** `dev-build` and `main-build` are created on the repository that runs the build.

## Conventions here

- `dev` holds the work, and each push builds the `dev-build` release. `main` is for tested versions.
- No Android Studio is needed. GitHub Actions builds the APK. The Capacitor CLI needs Node 24.
- The first release is English only. It has no iOS version and no Play Store signing yet (see README, "Not yet").
