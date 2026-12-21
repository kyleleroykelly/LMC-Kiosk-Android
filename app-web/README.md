# Android app layer

This directory owns the Android-specific screens and behavior. The build copies common files from `kyleleroykelly/todd-center-kiosk`, then installs these files at `www/app/` instead of using the kiosk's legacy app layer. The board and Android share `index.html`, `data.js` and `lang.js`; directory and floor-plan fixes remain common.

The files in this folder change the kiosk for the app. They load **only inside the app**: `index.html` checks for the app (`window.IN_APP`, true only when Android's app shell is around the page) and loads nothing from here otherwise. On the Clevertouch board and in a web browser the kiosk is exactly as before, with no switch or setting to show.

| File | What it does | Edit it? |
|---|---|---|
| `app-data.js` | Entrance positions for the Directions buttons, the live data addresses, the campus map's position on the globe | Yes, to correct an entrance or add a building |
| `app.css` | Phone (upright), tablet (upright) and sideways layouts | For layout changes |
| `app.js` | No start screen or idle reset; the "Getting there" card; your location on the campus map; the phone's own keyboard for search; tappable phone numbers, emails and links; the Android Back button | For app features |
| `one-lmc-emblem.webp` | The One LMC emblem at the left of the title bar, where the launch intro lands. An exact crop of the launch artwork (pixels 20,24 to 262,267 of `one_lmc_launch.webp`, `EMBLEM_BOX` in `LaunchIntroView.java`); keep the two in step | Only with the launch artwork |
| `app-early.js` | Reads the directory and events from the live site while the app runs, falling back to the copy built into the app. For events it reads the all-campus lists (`events-all.json`, `upcoming-all.json`) | Rarely |

Two more files are added by the app's build, not kept here: `app/capacitor.js` (the Android shell's page library) and `app/build-info.js` (the app's version, shown in the footer as "app 0.N.0-dev").

## How directions work

1. Each place shows a **Getting there** card under its room plate, with how far away it is and a **Directions** button. The button opens Google Maps with walking directions from where you are to the building's entrance (`APP_ENTRANCES` in `app-data.js`). It switches to driving when the phone is more than 2 km from the destination, regardless of campus. If the location is unknown, Google Maps chooses the travel mode.
2. Inside the selected building, the floor plan shows room locations. On the Todd Center plans the star is labeled Main lobby; it never represents the phone's actual location.
3. The campus map shows a blue dot where you are.

## Differences from the board

- Events: every event in the public LMC calendar, at any campus (the board shows only the Todd Center). Tapping an event in another building opens that building with Getting there.
- The header is LMC - Directions and Information. Find a person and Offices & rooms cover all campuses, and search no longer boosts Todd Center matches.
- Buildings & campuses opens a directory of LMC locations (including those without floor plans). Campus & building maps opens a picker for the Benton Harbor campus map and each available building plan; no building is assumed at launch.
- Programs remain embedded, but QR prompts become direct links. Admissions, advisor, catalog, PDF, phone and email links hand off to the phone's apps; internal program pages continue to use the app's Back stack.

The app asks for location the first time someone opens a place, and uses it only while the app is on screen. Nothing is sent anywhere: the distance is worked out on the phone, and only the destination goes to Google Maps when someone taps Directions.

## Keeping it working

`app.js` wraps a few of the kiosk's functions by name: `render`, `renderDetail`, `renderMap`, `renderSearch`, `renderEvents`, `score`, `roomCell`, `progLoad`, `eventRowHTML`, `bindEventRows`, `roomFromLocation`, `progWire`, `showProgKbd`, `ptnEmailQR` and `phoneCard`. It also uses `current`, `stack`, `go`, `back`, `goHome`, `applyStatic`, `fitMaps`, `buildingKey`, `campusOf`, `displayRoom`, `fmtTime`, `BDIR`, `BUILDING_NAME` and `YOU_ARE_HERE`. If one of these is renamed in `index.html`, update `app.js` too. This repository's build runs a check (`npm test`) that opens every main screen at phone and tablet sizes and fails if something is missing.

The first app release is English only.
