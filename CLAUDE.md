# LMC Kiosk Android

Read README.md first. In a fork, or when building from another copy of the kiosk (such as jmbenak-lmc/todd-center-kiosk), also read docs/notes-for-upstream-and-forks.md. Key points for code work:

- The app's Android-only screens, behavior and configuration live in this repository's `app-web/` (see its README). Assembly copies shared kiosk content from kyleleroykelly/todd-center-kiosk, replaces the legacy `app/` folder with these assets, and leaves the shared base untouched. Do not implement Android-only changes in the kiosk repository. Keep upstream-facing integration notes in its documentation when appropriate.
- The app layer must never show on the Clevertouch board or in a browser: it loads only when `window.IN_APP` is true (Capacitor's native platform). No visible app-mode switches.
- Branches here: `dev` for work (each push builds `dev-build`), `main` when tested.
- Build locally: `npm run assemble` then `npm test` (Playwright; on machines with `/opt/pw-browsers/chromium` the test uses that browser). The Capacitor CLI needs Node 24.
- First release is English only.
