/* =========================================================
   ANDROID APP SETTINGS
   Used only inside the Android app (see app/README.md). The kiosk
   board and web browsers never load this file.
   ========================================================= */

/* Where the app reads the directory and events while it runs, so it stays
   current without a new app build. The first address that answers wins; if
   none does (no signal), the app uses the copy built into it. */
const APP_DATA_SITES = [
  "https://kyleleroykelly.github.io/todd-center-kiosk/",
  "https://jmbenak-lmc.github.io/todd-center-kiosk/"
];

/* The door each "Directions" button leads to, by building key (the same
   keys as BUILDING_DIRECTIONS in data.js). lat/lng are the entrance itself,
   not the middle of the building, so Google Maps ends the route at the door.
   Positions come from OpenStreetMap's entrance points.
   - door: how the card names the entrance
   - address: shown on the card for places outside Benton Harbor
   TO CHECK on site: the Todd Center has two doors marked "main" (the other is
   lat 42.0948460, lng -86.3912045, about 25 m east), and the Main Building
   has none marked, so its accessible door on the south side is used. */
const APP_ENTRANCES = {
  todd:       {lat: 42.0948595, lng: -86.3915148, door: "main entrance"},
  hanson:     {lat: 42.0961216, lng: -86.3920370, door: "main entrance"},
  main:       {lat: 42.0966331, lng: -86.3925141, door: "south entrance"},
  mendel:     {lat: 42.0967433, lng: -86.3902605, door: "main entrance"},
  beckwith:   {lat: 42.0957268, lng: -86.3953964, door: "main entrance"},
  welch:      {lat: 42.1000241, lng: -86.3907264, door: "main entrance"},
  southhaven: {lat: 42.4099165, lng: -86.2439490, door: "entrance", address: "125 Veterans Blvd., South Haven"},
  niles:      {lat: 41.7988745, lng: -86.3190013, door: "entrance", address: "1905 Foundation Dr., Niles"},
  allegan:    {lat: 42.5347110, lng: -85.8272399, door: "entrance", address: "2891 116th Ave., Allegan"}
};

/* Places the campus map's blue "you are here" dot on maps/campus-bh.jpg.
   Worked out from six buildings' positions on the map and in OpenStreetMap
   (accurate to about 10 m): the map's x and y, as a fraction of the picture,
   are x = lng*X[0] + lat*X[1] + X[2] and y = lng*Y[0] + lat*Y[1] + Y[2].
   Redo this if the campus map picture changes. */
const APP_CAMPUS_GEO = {
  X: [93.70386414026791, 1.2261598020852982, 8044.214986692357],
  Y: [-2.959133087880378, -149.51693104954975, 6039.131529776726]
};

/* Over this straight-line distance (in meters), directions switch from walking to driving. */
const APP_WALK_LIMIT = 2000;

/* "Host your event here" opens this page (the kiosk shows it as a QR code). */
const APP_SPACE_USE = "https://www.lakemichigancollege.edu/community/space-use";
