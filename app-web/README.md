# Android app layer

This directory owns the Android-specific screens and behavior. The build copies common files from `kyleleroykelly/todd-center-kiosk`, then installs these files at `www/app/` instead of using the kiosk's legacy app layer. The board and Android share `index.html`, `data.js` and `lang.js`; directory and floor-plan fixes remain common.

The files in this folder change the kiosk for the app. They load **only inside the app**: `index.html` checks for the app (`window.IN_APP`, true only when Android's app shell is around the page) and loads nothing from here otherwise. On the Clevertouch board and in a web browser the kiosk is exactly as before, with no switch or setting to show.

| File | What it does | Edit it? |
|---|---|---|
| `app-data.js` | Entrance positions for the Directions buttons, the live data addresses, the campus map's position on the globe | Yes, to correct an entrance or add a building |
| `app.css` | Phone (upright), tablet (upright) and sideways layouts | For layout changes |
| `app.js` | Home search, saved and recent places, the name-first pages with Call, Email, Save, Share and Add to calendar; the "Getting there" card; your location on the campus map; the phone's own keyboard for search; the Android Back button; keeping your place in a list; screen reader focus | For app features |
| `one-lmc-emblem.webp` | The One LMC emblem at the left of the title bar, where the launch intro lands. An exact crop of the launch artwork (pixels 20,24 to 262,267 of `one_lmc_launch.webp`, `EMBLEM_BOX` in `LaunchIntroView.java`); keep the two in step | Only with the launch artwork |
| `app-early.js` | The directory and events: answers at once from the newest copy on the phone, then checks the live site in the background and redraws only if it is newer. For events it reads the all-campus lists (`events-all.json`, `upcoming-all.json`) | Rarely |

Two more files are added by the app's build, not kept here: `app/capacitor.js` (the Android shell's page library) and `app/build-info.js` (the app's version, shown in the footer as "app 0.N.0-dev").

## How directions work

1. Each place shows a **Getting there** card under its room plate, with how far away it is and a **Directions** button. The button opens Google Maps with walking directions from where you are to the building's entrance (`APP_ENTRANCES` in `app-data.js`). It switches to driving when the phone is more than 2 km from the destination, regardless of campus. If the location is unknown, Google Maps chooses the travel mode.
2. Inside the selected building, the floor plan shows room locations. On the Todd Center plans the star is labeled Main lobby; it never represents the phone's actual location.
3. The campus map shows a blue dot where you are.

## Differences from the board

- Events: every event in the public LMC calendar, at any campus (the board shows only the Todd Center). Tapping an event opens its own page, with Add to calendar, Share, and the map and Getting there when its building is known. The calendar can be narrowed to one building or campus; events with no place (closings, deadlines) always show.
- The header is LMC - Directions and Information. Find a person and Offices & rooms cover all campuses, and search no longer boosts Todd Center matches.
- Buildings & maps is one list: the Benton Harbor campus map, buildings with floor plans, and LMC's other locations. No building is assumed at launch.
- Home has one search across people, offices, rooms and buildings.
- Saved and recent places are kept in the phone's own storage (`localStorage`, `lmcApp.saved` and `lmcApp.recent`) and never sent anywhere. They are shown from the current directory, so a changed room or number stays right.
- Add to calendar and Share go through a small native plugin, `LmcActionsPlugin.java`. The calendar app opens with the event filled in, so the app needs no calendar permission. Times are LMC's (America/Detroit), whatever zone the phone is in.
- Programs remain embedded, but QR prompts become direct links. Admissions, advisor, catalog, PDF, phone and email links hand off to the phone's apps; internal program pages continue to use the app's Back stack.

The app asks for location the first time someone opens a place, and uses it only while the app is on screen. Nothing is sent anywhere: the distance is worked out on the phone, and only the destination goes to Google Maps when someone taps Directions.

## Keeping it working

`app.js` wraps a few of the kiosk's functions by name: `render`, `renderDetail`, `renderMap`, `renderSearch`, `renderEvents`, `renderCalendar`, `eventsByDay`, `rebuildAll`, `bindRows`, `score`, `roomCell`, `progLoad`, `eventRowHTML`, `bindEventRows`, `roomFromLocation`, `progWire`, `showProgKbd`, `ptnEmailQR` and `phoneCard`. It also uses `current`, `stack`, `go`, `back`, `goHome`, `applyStatic`, `fitMaps`, `buildingKey`, `campusOf`, `displayRoom`, `fmtTime`, `BDIR`, `BUILDING_NAME`, `YOU_ARE_HERE`, `ALL`, `DIR`, `SEARCH`, `renderList`, `todayAll`, `parseTime`, `dayKey` and `tick`; `app-early.js` calls `loadDirectory`, `loadEvents` and `loadUpcoming` when newer data arrives. If one of these is renamed in `index.html`, update `app.js` too. This repository's build runs a check (`npm test`) that opens every main screen at phone and tablet sizes and fails if something is missing.

## Accessibility

`npm test` runs axe's WCAG A and AA rules on the main screens at every size, checks that buttons are big enough to tap, and checks that nothing is cut off at 200% text. A new screen puts focus on its heading so TalkBack announces it; Back returns to the item you came from. Pinch zoom is on (`zoomEnabled` in `capacitor.config.json`). The embedded program finder is another site's page and isn't covered. None of this replaces trying the app with TalkBack on a phone.

The first app release is English only.
