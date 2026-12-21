# LMC Kiosk Android

Read README.md first. In a fork, or when building from another copy of the kiosk (such as jmbenak-lmc/todd-center-kiosk), also read docs/notes-for-upstream-and-forks.md. Key points for code work:

- The app's screens and its app-only behaviour live in the kiosk repository (kyleleroykelly/todd-center-kiosk), in `app/` (see its `app/README.md`). This repository is the Capacitor shell, the build and the screen check. Kiosk changes for the app go on the kiosk's `kyle_dev` branch.
- The app layer must never show on the Clevertouch board or in a browser: it loads only when `window.IN_APP` is true (Capacitor's native platform). No visible app-mode switches.
- Branches here: `dev` for work (each push builds `dev-build`), `main` when tested.
- Build locally: `npm run assemble` then `npm test` (Playwright; on machines with `/opt/pw-browsers/chromium` the test uses that browser). The Capacitor CLI needs Node 24.
- First release is English only.
