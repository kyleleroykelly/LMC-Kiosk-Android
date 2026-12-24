/* =========================================================
   ANDROID APP LAYER
   Loaded at the end of index.html, and only inside the Android app
   (window.IN_APP). The kiosk board and web browsers never run it.
   It changes the kiosk for a phone or tablet:
   - no start screen, idle reset or full-screen requests
   - a "Getting there" card on each place: how far away it is, and a
     Directions button that opens Google Maps to the building's entrance
     (APP_ENTRANCES in app/app-data.js). The kiosk's own directions then
     take over inside the building.
   - a blue dot for your location on the campus map
   - one search across people, offices, rooms and buildings, from Home
   - each page starts with its name, then buttons to call, email, save,
     share or add to the phone's calendar
   - saved and recent places, kept on the phone
   - the phone's own keyboard for searching, tappable phone numbers,
     email addresses and links instead of QR codes
   - the Android Back button steps back through the kiosk's screens
   It works by wrapping a few of the kiosk's own functions (renderDetail,
   renderMap, renderSearch, renderEvents...). If one of those is renamed in
   index.html, update the matching line here.
   ========================================================= */
(function(){
"use strict";

/* ---------- Wording (the first app release is English only) ---------- */
const WORDS = {
  en: {
    "app.dir.title": "Getting there",
    "app.dir.route": "Directions to the {building} {door}.",
    "app.dir.address": "Directions to {building}, {address}.",
    "app.dir.inside": "Use the floor plan to locate your destination.",
    "app.dir.button": "Directions",
    "app.dir.opens": "Opens Google Maps",
    "app.dir.away": "About {dist} away",
    "app.dir.walkTime": "{min} min walk",
    "app.dir.here": "You're near {building}.",
    "app.dir.finding": "Finding your location…",
    "app.dir.noLocation": "Location is off, so the distance isn't shown.",
    "app.dir.turnOn": "Turn on location",
    "app.map.you": "You",
    "app.map.offMap": "You're outside this map",
    "app.search.label": "Search",
    "header.building": "LMC - Directions and Information",
    "header.campus": "Lake Michigan College",
    "tile.offices.sub": "Offices, classrooms and listed rooms across LMC",
    "tile.campus.title": "Buildings & maps",
    "tile.campus.sub": "Campus map, floor plans and directions",
    "list.offices.sub": "Offices and listed rooms at all LMC campuses",
    "list.people.subAll": "Faculty and staff across LMC, grouped by campus",
    "search.none": "Nothing matches \"{q}.\" Check the spelling or try fewer letters.",
    "programs.unavailable": "Programs aren't available right now. Try opening the program finder in your browser.",
    "app.buildings.title": "Buildings & maps",
    "app.buildings.sub": "Choose the campus map or a location.",
    "app.buildings.noPlan": "Directions · No floor plan available",
    "app.buildings.plan": "Floor plans & directions",
    "app.search.home": "Search people, rooms and buildings",
    "app.search.ph": "Name, office, room or building",
    "app.search.hint": "Type a name, an office like \"Financial Aid,\" a room number like \"L-310,\" or a building.",
    "app.act.call": "Call",
    "app.act.email": "Email",
    "app.act.save": "Save",
    "app.act.saved": "Saved",
    "app.act.calendar": "Add to calendar",
    "app.act.share": "Share",
    "app.act.copied": "Copied",
    "app.act.eventPage": "Event page",
    "app.saved.title": "Saved & recent",
    "app.saved.sub": "Kept only on this device.",
    "app.saved.saved": "Saved",
    "app.saved.recent": "Recent",
    "app.saved.all": "See all",
    "app.saved.clear": "Clear recent places",
    "app.saved.empty": "Nothing here yet. Open a person, office or building and tap Save.",
    "app.saved.gone": "No longer in the directory",
    "app.data.saved": "Saved copy from {date}",
    "app.event.noMap": "No map is available for this location.",
    "cal.prev": "Prev",
    "cal.next": "Next",
    "cal.prevLabel": "Prev month",
    "app.cal.filter": "Show events at",
    "app.cal.all": "All places",
    "app.cal.dayEmpty": "No events are scheduled at {place} on this day.",
    /* The kiosk's own wording that reads differently on a phone */
    "detail.noRoomContact": "No room is listed in the directory. Call or email first to find out where to go.",
    "map.youAreHere": "Main lobby",
    "dir.thisFloor": "{floor}.",
    "dir.otherBuilding": "",
    "dir.takeStairs": "The elevator and spiral stairs in the lobby connect the floors.",
    "mapinfo.campus": `<div class="dir">The blue dot shows where you are, when your phone's location is on.</div></div>`,
    "promo.scan": "Tap here to request a space.",
    /* The app lists everyone at LMC and events at every campus */
    "tile.people.sub": "Faculty and staff anywhere at LMC",
    "events.none": "No events are scheduled at LMC today.",
    "cal.sub": "Events at every LMC campus from the public LMC calendar. Tap a day to see what's on, or an event to share it or add it to your calendar.",
    "cal.dayEmpty": "No events are scheduled at LMC on this day."
  }
};
Object.entries(WORDS).forEach(([lang, w]) => { if (STRINGS[lang]) Object.assign(STRINGS[lang], w); });
applyStatic();   // the page's fixed wording, again with the app's changes
document.title = t("header.building");
// Todd Center shortcuts don't belong on a campus-wide home, and maps are under Buildings & maps.
document.querySelector("#v-home .quick").remove();

/* ---------- One LMC emblem in the title bar ----------
   The native launch intro (LaunchIntroView.java) flies the emblem from the
   middle of the screen to this spot. While it flies, the native side asks
   appEmblemTarget() where to land, which hides this copy; appEmblemLanded()
   shows it again the moment the flying one arrives, so there is only ever one.
   With no intro (warm start, animations off, screen reader) it simply shows. */
const emblem = document.createElement("img");
emblem.className = "app-emblem";
emblem.src = "app/one-lmc-emblem.webp";
emblem.alt = "";                                   // decorative: the title says who we are
const bldg = document.querySelector("header .bldg");
if (bldg) bldg.parentNode.insertBefore(emblem, bldg);
window.appEmblemTarget = () => {
  const r = emblem.getBoundingClientRect();
  if (!emblem.isConnected || r.width < 4 || r.height < 4) return null;
  document.documentElement.classList.add("emblem-flying");
  return {x: r.left, y: r.top, w: r.width, h: r.height, vw: window.innerWidth};
};
window.appEmblemLanded = () => document.documentElement.classList.remove("emblem-flying");

/* On the Todd Center plans the star is where the kiosk's directions start: the lobby. */
YOU_ARE_HERE.label = "Main lobby";
/* BUILDING_DIRECTIONS describe the walk from the Todd Center; the app gives directions from where you are instead. */
Object.keys(BDIR).forEach(key => { BDIR[key] = {...BDIR[key], text:""}; });
const ENTR = typeof APP_ENTRANCES === "object" && APP_ENTRANCES ? APP_ENTRANCES : {};
const WALK_LIMIT = typeof APP_WALK_LIMIT === "number" ? APP_WALK_LIMIT : 2000;

/* ---------- No start screen, idle reset or video ---------- */
$("#attract").classList.add("hidden");
try { vid.pause(); vid.removeAttribute("src"); vid.load(); } catch (_){}
const build = window.APP_BUILD || {};
if (build.version) $("#kiosk-version").textContent += " · app " + build.version;

/* ---------- Location ---------- */
let pos = null;          // {lat, lng, acc}
let locState = "off";    // off | finding | on | denied | unavailable
let watchId = null, wanted = false;
function startLocation(force){
  wanted = true;
  if (watchId != null || !navigator.geolocation) return;
  if (locState === "denied" && !force) return;   // don't ask again until they tap "Turn on location"
  if (!pos) locState = "finding";
  watchId = navigator.geolocation.watchPosition(p => {
    pos = {lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy};
    locState = "on"; updateLocation();
  }, err => {
    locState = err.code === 1 ? "denied" : (pos ? "on" : "unavailable");
    if (err.code === 1) stopLocation();
    updateLocation();
  }, {enableHighAccuracy: true, maximumAge: 15000, timeout: 30000});
}
function stopLocation(){ if (watchId != null){ navigator.geolocation.clearWatch(watchId); watchId = null; } }
/* Location is used only while the app is on screen. */
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stopLocation(); else if (wanted) startLocation();
});
function meters(a, b){
  const R = 6371000, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
function distText(m){
  const ft = m * 3.28084, mi = m / 1609.344;
  if (ft < 500) return Math.max(50, Math.round(ft / 50) * 50) + " ft";
  if (mi < 10) return mi.toFixed(1) + " mi";
  return Math.round(mi) + " mi";
}

/* ---------- "Getting there" card ---------- */
function dirURL(E, drive){
  // When the user's location is unknown, let Google Maps choose the travel
  // mode instead of assuming the user is close to Benton Harbor.
  return `https://www.google.com/maps/dir/?api=1&destination=${E.lat},${E.lng}`
    + (drive == null ? "" : "&travelmode=" + (drive ? "driving" : "walking"));
}
function cardHTML(bkey, hasInside){
  const E = ENTR[bkey]; if (!E) return "";
  const building = esc(dx(BUILDING_NAME[bkey] || ""));
  const how = E.address ? t("app.dir.address", {building, address: esc(E.address)})
    : t("app.dir.route", {building, door: esc(E.door)});
  const inside = hasInside ? " " + t("app.dir.inside") : "";
  return `<div class="appdir" data-b="${bkey}">
    <div class="appdir-head"><b>${t("app.dir.title")}</b><span class="appdir-dist" aria-live="polite"></span></div>
    <p>${how}${inside}</p>
    <div class="appdir-btns"><a class="appdir-go" href="${dirURL(E, null)}">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11 21 3l-8 18-2-8z"/></svg>
      <span>${t("app.dir.button")}</span></a><small>${t("app.dir.opens")}</small>
      <button class="appdir-loc hidden" type="button">${t("app.dir.turnOn")}</button></div>
  </div>`;
}
/* Fills in each card's distance, and picks walking or driving, from the latest location. */
function updateCards(){
  document.querySelectorAll(".appdir[data-b]").forEach(card => {
    const E = ENTR[card.dataset.b]; if (!E) return;
    const span = card.querySelector(".appdir-dist"), go = card.querySelector(".appdir-go"), on = card.querySelector(".appdir-loc");
    on.classList.toggle("hidden", locState !== "denied");
    // A screen reader hears the first distance, not every step of the walk.
    const out = {set textContent(v){
      if (span.textContent !== v) span.textContent = v;
      if (pos) setTimeout(() => span.removeAttribute("aria-live"), 1500);
    }};
    if (!pos){
      out.textContent = locState === "finding" ? t("app.dir.finding") : locState === "denied" ? t("app.dir.noLocation") : "";
      return;
    }
    const m = meters(pos, E), drive = m > WALK_LIMIT;
    go.href = dirURL(E, drive);
    if (m < 75) out.textContent = t("app.dir.here", {building: dx(BUILDING_NAME[card.dataset.b] || "")});
    else out.textContent = t("app.dir.away", {dist: distText(m)}) + (drive ? "" : " · " + t("app.dir.walkTime", {min: Math.max(1, Math.round(m / 80))}));
  });
}
document.addEventListener("click", e => {
  if (e.target.closest(".appdir-loc")){ locState = "finding"; updateCards(); startLocation(true); }
});

/* ---------- Your location on the campus map ---------- */
const GEO = typeof APP_CAMPUS_GEO === "object" && APP_CAMPUS_GEO ? APP_CAMPUS_GEO : null;
function onCampusMap(p){
  if (!GEO || !p) return null;
  const x = p.lng * GEO.X[0] + p.lat * GEO.X[1] + GEO.X[2], y = p.lng * GEO.Y[0] + p.lat * GEO.Y[1] + GEO.Y[2];
  return x >= 0 && x <= 1 && y >= 0 && y <= 1 ? {x, y} : null;
}
const DOT = '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7" fill="#1F6FD1" stroke="#fff" stroke-width="3"/></svg>';
function updateCampusDot(){
  document.querySelectorAll(".mapcard").forEach(card => {
    const img = card.querySelector(".mapzoom img");
    if (!img || !/campus-bh\.jpg$/.test(img.getAttribute("src") || "")) return;
    card.querySelectorAll(".pin.yah").forEach(p => p.remove());   // the kiosk's star (the Todd Center)
    const zoom = card.querySelector(".mapzoom");
    let dot = zoom.querySelector(".pin.me");
    const q = onCampusMap(pos);
    if (q){
      if (!dot){ zoom.insertAdjacentHTML("beforeend", `<div class="pin me"><span class="ring"></span>${DOT}</div>`); dot = zoom.querySelector(".pin.me"); }
      dot.style.left = (q.x * 100).toFixed(2) + "%"; dot.style.top = (q.y * 100).toFixed(2) + "%";
    } else if (dot) dot.remove();
    const key = card.querySelector(".maplegend .yahkey");
    if (key){
      key.classList.toggle("hidden", !pos);
      key.innerHTML = pos ? (q ? `${DOT}${t("app.map.you")}` : esc(t("app.map.offMap"))) : "";
    }
  });
}
function updateLocation(){ updateCards(); updateCampusDot(); }

/* Held upright, the map frame takes the map's own shape instead of a fixed height, so a
   wide map doesn't sit in a band of empty space. */
function sizeMaps(){
  const upright = window.matchMedia("(orientation: portrait)").matches;
  document.querySelectorAll(".mapcard:not(.full) .mapstage").forEach(st => {
    const ar = +(st.querySelector(".mapbox") || {dataset: {}}).dataset.ar || 0;
    st.style.height = upright && ar ? Math.round(Math.min(st.clientWidth / ar, window.innerHeight * 0.75)) + "px" : "";
  });
  fitMaps();
}
window.addEventListener("resize", () => requestAnimationFrame(sizeMaps));
window.matchMedia("(orientation: portrait)").addEventListener("change", () => {
  if (current?.view === "map" && current.bkey) render();
});

/* ---------- Wrapping the kiosk's screens ---------- */
function addCard(bkey){
  const left = $("#detail .dleft"); if (!left || !ENTR[bkey]) return;
  const plate = left.querySelector(".plate");
  const hasInside = !!(bkey !== "campus" && BUILDINGS[bkey] && document.querySelector("#detail .mapcard"));
  (plate || left.firstElementChild).insertAdjacentHTML("afterend", cardHTML(bkey, hasInside));
}
/* The directory writes numbers several ways, some with an extension ("269-927-1000 1234").
   After a comma, the dialer waits for the answer and then sends the extension. Anything
   that isn't a full number is shown but not linked. */
function telHref(phone){
  const m = String(phone || "").match(/(\d{3})\D{0,3}(\d{3})\D{0,2}(\d{4})(?:[^\d;\/]+(\d{2,6}))?(?!\d)/);
  return m ? `tel:+1${m[1]}${m[2]}${m[3]}${m[4] ? "," + m[4] : ""}` : "";
}
/* Phone numbers and email addresses open the phone's dialer or mail app. */
function linkContacts(item){
  document.querySelectorAll("#detail .info dd").forEach(dd => {
    const v = dd.textContent.trim();
    if (item.phone && v === item.phone && telHref(v)) dd.innerHTML = `<a href="${telHref(v)}">${esc(v)}</a>`;
    else if (item.email && v === item.email) dd.innerHTML = `<a href="mailto:${esc(v)}">${esc(v)}</a>`;
  });
}
phoneCard = () => "";   // the kiosk's QR code card; the app's card replaces it

// Only an explicit building / room identifies the user's destination. The
// board assumes an unclassified entry is in Todd; the app must not do that.
function destinationKey(item){
  return item.bkey || buildingKey(item.campus, item.buildingName, item.room) || "";
}
const kioskRoomCell = roomCell;
roomCell = function(item){
  if (item.appBuilding) return '<span class="app-choice-arrow" aria-hidden="true">›</span>';
  if (item.room && destinationKey(item) === "todd"){
    return `<span class="room${isCode(item.room) ? "" : " txt"}">${esc(item.room)}<small>${esc(shortBuilding(item) || "Todd Center")}</small></span>`;
  }
  if (item.show || (!item.room && destinationKey(item) === "todd")){
    return `<span class="room ask">${esc(shortBuilding(item) || "Todd Center")}</span>`;
  }
  return kioskRoomCell(item);
};
const kioskScore = score;
score = function(item, q){
  let n = kioskScore(item, q);
  if (n < 0) return n;
  n -= item.bkey === "todd" ? 6 : item.campus === BH ? 1 : 0;
  return item.appBuilding && n > 0 ? n + 5 : n;   // "Hanson" finds the building before the rooms in it
};

/* ---------- Name first, then what you can do ---------- */
const ICON = {
  call: '<path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
  email: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  save: '<path d="m12 3 2.7 5.8 6.3.7-4.7 4.3 1.3 6.2-5.6-3.2L6.4 20l1.3-6.2L3 9.5l6.3-.7z"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M12 13v5M9.5 15.5h5"/>',
  share: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8.3 10.8 7.4-4.5M8.3 13.2l7.4 4.5"/>',
  page: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/>'
};
const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[name]}</svg>`;
function actions(item){
  const box = document.createElement("div");
  box.className = "app-actions";
  const add = (tag, name, label, set) => {
    const el = document.createElement(tag);
    el.className = "app-act"; el.innerHTML = icon(name) + `<span>${esc(label)}</span>`;
    set(el); box.append(el);
  };
  const tel = telHref(item.phone);
  if (tel) add("a", "call", t("app.act.call"), a => { a.href = tel; a.setAttribute("aria-label", `${t("app.act.call")} ${item.name}`); });
  if (item.email) add("a", "email", t("app.act.email"), a => { a.href = "mailto:" + item.email; a.setAttribute("aria-label", `${t("app.act.email")} ${item.name}`); });
  if (item.event){
    add("button", "calendar", t("app.act.calendar"), b => b.addEventListener("click", () => addToCalendar(item.event)));
    add("button", "share", t("app.act.share"), b => b.addEventListener("click", () => shareEvent(item.event, b)));
    const url = eventURL(item.event);
    if (url) add("a", "page", t("app.act.eventPage"), a => { a.href = url; });
  } else if (keyOf(item)){
    add("button", "save", "", b => {
      const draw = () => {
        const on = isSaved(item);
        b.setAttribute("aria-pressed", on);
        const label = t(on ? "app.act.saved" : "app.act.save");
        b.setAttribute("aria-label", `${label} ${item.name}`);
        b.lastChild.textContent = label;
      };
      draw();
      b.addEventListener("click", () => { toggleSaved(item); draw(); });
    });
  }
  return box;
}
/* The kiosk leads with the room, for someone standing at the board. On a phone the page
   starts with who or what you opened. */
function addHead(item){
  const left = $("#detail .dleft"), info = left.querySelector(".info");
  const name = info.querySelector("h2"), title = info.querySelector(".title");
  const buttons = actions(item);
  if (item.appBuilding){   // the plate already is the name
    name.remove();
    left.querySelector(".plate").after(buttons);
    return;
  }
  const head = document.createElement("div");
  head.className = "app-head";
  head.append(name, title, buttons);
  if (item.event && item.event.details){
    const p = document.createElement("p");
    p.className = "app-details"; p.textContent = item.event.details;
    head.append(p);
  }
  left.prepend(head);
  if (!info.children.length) info.remove();
}

const kioskRenderDetail = renderDetail;
renderDetail = function(item){
  const bkey = destinationKey(item);
  // A nonempty unknown key prevents the shared renderer's fallback to Todd.
  kioskRenderDetail({...item, bkey: bkey || "unknown"});
  $("#detail").classList.remove("app-map-view");
  const plate = $("#detail .plate");
  if (bkey === "todd" && item.kind === "person" && !item.room){
    // Don't route someone to the kiosk's help desk when their office is unknown.
    plate.innerHTML = `<div class="bigroom txt">Todd Center</div><div class="where">${t(item.phone || item.email ? "detail.noRoomContact" : "detail.noRoom")}</div>`;
    $("#detail .mapcard")?.remove();
    $("#detail").style.gridTemplateColumns = "minmax(0,1fr)";
  }
  if (item.appBuilding && plate){
    plate.innerHTML = `<div class="bigroom txt">${esc(item.buildingName)}</div><div class="where">${esc(item.campus || "")}</div>`;
  }
  if (item.event && !bkey){   // an event whose place isn't a building we know
    if (item.event.location) plate.innerHTML = `<div class="bigroom txt">${esc(item.event.location)}</div><div class="where">${t("app.event.noMap")}</div>`;
    else plate.remove();
  }
  addHead(item);
  addCard(bkey);
  linkContacts(item);
  sizeMaps();
  if (ENTR[bkey]) startLocation();
  updateLocation();
};

/* ---------- Buildings, as places you can search for and save ---------- */
const CAMPUS_MAP = "Benton Harbor campus map";
function buildingItem(bkey){
  const name = bkey === "campus" ? CAMPUS_MAP : BUILDING_NAME[bkey];
  return {kind:"building", appBuilding:true, bkey, name, buildingName:name, campus: bkey === "campus" ? BH : campusOf("", bkey),
    title: bkey === "campus" ? "Campus overview" : t(MAP_ORDER.includes(bkey) ? "app.buildings.plan" : "app.buildings.noPlan").replace(/&amp;/g, "&")};
}
const kioskRebuildAll = rebuildAll;
rebuildAll = function(){
  kioskRebuildAll();
  ALL.push(...["campus", ...Object.keys(ENTR)].map(buildingItem));
  byKey = null;
};
SEARCH.all = {button:"app.search.home", match: () => true, ph:"app.search.ph", hint:"app.search.hint"};

function openItem(item){
  if (!item.appBuilding) return go({view:"detail", item});
  if (MAP_ORDER.includes(item.bkey)) return go({view:"map", bkey:item.bkey});
  go({view:"detail", item:{...item, title:"Floor plans are not available for this location."}});
}
bindRows = function(container, items){
  container.querySelectorAll(".row").forEach(r => r.addEventListener("click", () => openItem(items[+r.dataset.i])));
};

/* ---------- Saved and recent places ----------
   Kept in the phone's own storage; nothing is sent anywhere. Each is stored with a copy of
   its entry, but shown from the current directory, so a changed room or number is current. */
const RECENT_MAX = 8;
let byKey = null;
function keyOf(item){
  if (item.event) return "";
  if (item.appBuilding) return "b|" + item.bkey;
  if (item.kind === "person") return item.email || item.bkey ? `p|${item.name}|${item.email || item.bkey}` : "";
  return `${item.kind}|${item.name}|${item.bkey || ""}`;
}
function readPlaces(which){
  try { const v = JSON.parse(localStorage.getItem("lmcApp." + which) || "[]"); return Array.isArray(v) ? v.filter(p => p && p.key && p.item && p.item.name) : []; }
  catch (_){ return []; }
}
const places = {saved: readPlaces("saved"), recent: readPlaces("recent")};
function writePlaces(which){ try { localStorage.setItem("lmcApp." + which, JSON.stringify(places[which])); } catch (_){} }
const isSaved = item => places.saved.some(p => p.key === keyOf(item));
function toggleSaved(item){
  const key = keyOf(item);
  if (isSaved(item)) places.saved = places.saved.filter(p => p.key !== key);
  else places.saved.unshift({key, item});
  writePlaces("saved");
}
function addRecent(item){
  const key = keyOf(item); if (!key) return;
  places.recent = [{key, item}, ...places.recent.filter(p => p.key !== key)].slice(0, RECENT_MAX);
  writePlaces("recent");
}
/* The entry as the directory has it now. Someone who has left drops out of Recent, and is
   marked in Saved so it can be removed. */
function currentPlaces(which){
  if (!byKey) byKey = new Map(ALL.map(i => [keyOf(i), i]));
  return places[which].map(p => byKey.get(p.key) || (!dirLoaded ? p.item : which === "saved" ? {...p.item, title: t("app.saved.gone")} : null)).filter(Boolean);
}
function savedAndRecent(){
  const saved = currentPlaces("saved"), keys = new Set(places.saved.map(p => p.key));
  return {saved, recent: currentPlaces("recent").filter(i => !keys.has(keyOf(i)))};
}
function renderSaved(){
  const {saved, recent} = savedAndRecent();
  renderList(t("app.saved.title"), t("app.saved.sub"), [
    ...(saved.length ? [{header: t("app.saved.saved")}, ...saved] : []),
    ...(recent.length ? [{header: t("app.saved.recent")}, ...recent] : [])
  ], {empty: t("app.saved.empty"), more: recent.length ? {label: t("app.saved.clear"), go: () => { places.recent = []; writePlaces("recent"); render(); }} : null});
}

/* Home: one search box above the tiles, and saved and recent places below them. */
$("#v-home .homemain").insertAdjacentHTML("afterbegin",
  `<button class="search-launch" id="app-search">${icon("search")}<span>${esc(t("app.search.home"))}</span></button>`);
$("#app-search").addEventListener("click", () => { query = ""; go({view:"search", filter:"all", scope:"all"}); });
$("#v-home .homemain").insertAdjacentHTML("beforeend", '<section id="app-places" class="hidden" aria-labelledby="app-places-h"></section>');
function renderHomePlaces(){
  const {saved, recent} = savedAndRecent(), box = $("#app-places"), list = [...saved, ...recent].slice(0, 10);
  box.classList.toggle("hidden", !list.length);
  if (!list.length){ box.innerHTML = ""; return; }
  box.innerHTML = `<div class="app-places-head"><h2 id="app-places-h">${esc(t("app.saved.title"))}</h2><button class="app-link" id="app-places-all">${esc(t("app.saved.all"))}</button></div>
    <div class="app-strip">${list.map((i, n) => `<button class="app-place" data-n="${n}">${n < saved.length ? `<span class="app-star">${icon("save")}</span><span class="app-sr">${esc(t("app.saved.saved"))}: </span>` : ""}<span>${esc(i.name)}</span></button>`).join("")}</div>`;
  box.querySelectorAll("[data-n]").forEach(b => b.addEventListener("click", () => openItem(list[+b.dataset.n])));
  $("#app-places-all").addEventListener("click", () => go({view:"saved"}));
}
rebuildAll();   // again, now with the buildings

const chooseBuilding = bkey => openItem(buildingItem(bkey));
// Reuse the list layout without reusing its kiosk-specific row actions.
function renderChoices(title, sub, groups, onChoose){
  renderList(title, sub, []);
  const box = $("#list");
  box.innerHTML = groups.filter(g => g.items.length).map(g =>
    `<div class="grouphead">${esc(g.title)}</div>` + g.items.map(i =>
      `<button class="row app-choice" data-choice="${esc(i.key)}"><div><div class="n">${esc(i.name)}</div><div class="s">${esc(i.sub)}</div></div><span class="app-choice-arrow" aria-hidden="true">›</span></button>`).join("")
  ).join("");
  box.querySelectorAll("[data-choice]").forEach(b => b.addEventListener("click", () => onChoose(b.dataset.choice)));
}
function buildingChoices(keys){
  const items = keys.filter(k => BUILDING_NAME[k]).map(key => ({
    key, name: BUILDING_NAME[key],
    sub: MAP_ORDER.includes(key) ? t("app.buildings.plan") : t("app.buildings.noPlan"),
    campus: campusOf("",key)
  })).sort((a,b) => a.name.localeCompare(b.name));
  return [
    {title:BH, items:items.filter(i => i.campus === BH)},
    {title:"Other LMC locations", items:items.filter(i => i.campus !== BH)}
  ];
}
/* One list for the campus map, floor plans and directions. */
function renderBuildings(){
  const [bh, other] = buildingChoices(Object.keys(ENTR));
  if (BUILDINGS.campus) bh.items.unshift({key:"campus", name:CAMPUS_MAP, sub:"Campus overview"});
  renderChoices(t("app.buildings.title"), t("app.buildings.sub"), [bh, other], chooseBuilding);
}

const kioskRenderMap = renderMap;
renderMap = function(){
  if (!current.bkey || !BUILDINGS[current.bkey]) return renderBuildings();
  const bkey = current.bkey;
  kioskRenderMap();
  $("#detail").classList.add("app-map-view");
  // Map choices are on their own screen. Back returns to that list rather
  // than a long row of buttons stealing space from the floor plan.
  $("#detail .mapchips")?.remove();
  // The shared renderer includes a destination legend even for a plain floor
  // plan. Leave only actual map landmarks when no room is selected.
  if (!document.querySelector("#detail .pin.target")){
    const legend = $("#detail .maplegend");
    if (legend) [...legend.children].filter(el => el.textContent.trim() === t("map.destination")).forEach(el => el.remove());
  }
  addCard(bkey);
  if (window.matchMedia("(orientation: portrait)").matches){
    const left = $("#detail .dleft"), map = $("#detail .mapcard");
    // DOM order agrees with reading and tab order on a phone.
    if (map) left.querySelector(".plate").after(map);
  }
  $("#detail .plate").after(actions(buildingItem(bkey)));
  sizeMaps();
  startLocation();
  updateLocation();
};

/* "Host your event here": a link instead of a QR code. */
const kioskRenderEvents = renderEvents;
renderEvents = function(){
  kioskRenderEvents();
  if (window.appData){
    const {covered} = todayAll(), since = appData.offlineSince("events.json");
    if (!covered && (appData.busy("events.json") || appData.busy("upcoming.json"))) $("#events").innerHTML = `<div class="ev-empty">${t("events.loading")}</div>`;
    $("#events-status").textContent = since ? t("app.data.saved", {date: since.toLocaleDateString([], {month:"short", day:"numeric"})}) : "";
  }
  linkPromo();
};
function linkPromo(){
  document.querySelectorAll("div.ev-promo").forEach(p => {
    const a = document.createElement("a");
    a.className = "ev-promo"; a.href = typeof APP_SPACE_USE === "string" ? APP_SPACE_USE : "#";
    a.innerHTML = p.innerHTML;
    p.replaceWith(a);
  });
}

/* ---------- Search with the phone's own keyboard ---------- */
$("#v-search .searchbox").insertAdjacentHTML("afterbegin",
  `<input id="appq" type="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="40" aria-label="${esc(t("app.search.label"))}">`);
const qin = $("#appq");
qin.addEventListener("input", () => { query = qin.value.toLowerCase(); renderSearch(); });
qin.addEventListener("keydown", e => {
  e.stopPropagation();   // the kiosk's own laptop-keyboard typing would add each letter twice
  if (e.key === "Enter") qin.blur();
});
let searchShown = null;
const kioskRenderSearch = renderSearch;
renderSearch = function(){
  kioskRenderSearch();
  qin.placeholder = $("#q").dataset.ph || "";
  if (qin.value.toLowerCase() !== query) qin.value = query;
  if (searchShown !== current){ searchShown = current; if (!query) qin.focus(); }
};

/* ---------- Programs and the partner site ---------- */
showProgKbd = () => {};   // the phone's keyboard does the typing
// The board injects PROG_CSS to disable off-site actions and hide application,
// catalog and PDF links. The phone should instead keep those links usable.
const kioskProgLoad = progLoad;
progLoad = async function(page){
  const url = new URL(page || "", PROGRAMS_SITE).href;
  try {
    const {html, hash} = await kioskProgLoad(page);
    const d = new DOMParser().parseFromString(html, "text/html");
    d.querySelectorAll("head style").forEach(st => {
      if (st.textContent === PROG_CSS) st.remove();
    });
    const q = d.getElementById("site-q");
    if (q) q.removeAttribute("inputmode");
    // The current program finder puts a QR code pointing to the same program
    // next to a hidden Admissions CTA. Use the original CTA and a direct link
    // to that program, without recreating or scanning the code.
    d.querySelectorAll('img[alt*="QR code" i]').forEach(img => {
      const apply = img.closest(".apply");
      img.remove();
      if (!apply) return;
      apply.querySelectorAll("p").forEach(p => {
        if (/scan the code/i.test(p.textContent)) p.remove();
      });
      const link = d.createElement("a");
      link.className = "cta app-program-browser";
      link.href = url;
      link.dataset.appExternal = "true";
      link.textContent = "Open program page in browser";
      (apply.querySelector(".cta")?.parentElement || apply).append(link);
    });
    const st = d.createElement("style");
    st.textContent = `
      html{-webkit-user-select:text;user-select:text}
      .app-program-browser{margin-top:.25rem;background:#fff!important;color:#971527!important;border:2px solid currentColor!important}
      .apply a:focus-visible{outline:3px solid #1F6FD1;outline-offset:3px}
    `;
    d.head.append(st);
    return {html:"<!DOCTYPE html>" + d.documentElement.outerHTML, hash};
  } catch (err){
    console.warn("Programs load failed:", err.message || err);
    return {html:`<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{font:1rem system-ui,sans-serif;margin:2rem;color:#263442}a{display:inline-block;padding:.8rem 1rem;border-radius:.5rem;background:#971527;color:white;font-weight:700;text-decoration:none}</style></head><body><h2>Programs</h2><p>${esc(t("programs.unavailable"))}</p><a href="${esc(url)}" data-app-external="true">Open program finder in browser</a></body></html>`, hash:""};
  }
};
progWire = function(d, hash){
  d.addEventListener("click", e => {
    const a = e.target.closest && e.target.closest("a[href]");
    if (!a) return;
    e.preventDefault();
    const raw = a.getAttribute("href");
    if (raw.startsWith("#")) return progJump(d, raw.slice(1));
    let u;
    try { u = new URL(a.href); } catch (_) { return; }
    if (!a.dataset.appExternal && u.href.startsWith(PROGRAMS_SITE) && !/\.pdf$/i.test(u.pathname)){
      return go({view:"programs", page:u.href.slice(PROGRAMS_SITE.length)});
    }
    // Navigate the TOP frame, not srcdoc. Capacitor's native BridgeClient
    // hands external HTTPS, mailto, phone and PDF links to Android intents.
    if (["http:", "https:", "mailto:", "tel:"].includes(u.protocol)) location.href = u.href;
  }, true);
  if (hash) progJump(d, hash);
};
ptnEmailQR = href => { location.href = href; };

/* ---------- Android: Back button and status bar ---------- */
const cap = window.Capacitor;
try {
  if (cap && cap.registerPlugin){
    const AppPlugin = cap.registerPlugin("App");
    const listening = AppPlugin.addListener("backButton", () => {
      if (!$("#ptn-qr").classList.contains("hidden")) return $("#ptn-qr").classList.add("hidden");
      if (current.full){ current.full = false; return render(); }
      if (stack.length) return back();
      if (current.view !== "home") return goHome();
      AppPlugin.exitApp();
    });
    if (listening && listening.catch) listening.catch(err => console.warn("Back button:", err.message || err));
  }
} catch (err){ console.warn("Back button:", err.message || err); }
try {
  const SB = window.capacitorExports && window.capacitorExports.SystemBars;
  if (SB) SB.setStyle({style: "DARK"}).catch(() => {});   // light icons on the dark bars
} catch (_){}

/* ---------- All of LMC: no Todd Center / All of LMC switch ---------- */
const kioskRender = render;
function renderView(){
  if (current.view === "home"){ kioskRender(); return renderHomePlaces(); }
  if (current.view === "saved") return renderSaved();
  if (current.view === "offices"){
    const items = ALL.filter(d => d.kind !== "person" && d.kind !== "building");
    return renderList(t("list.offices.title"), t("list.offices.sub"),
      grouped(items, (a,b) => a.name.localeCompare(b.name) || (a.buildingName || "").localeCompare(b.buildingName || "")),
      {search:"places", loading:!dirLoaded});
  }
  if (current.view === "campus") return renderBuildings();
  if (current.view === "people"){
    current.scope = "all";
    return renderList(t("list.people.title"), t("list.people.subAll"),
      grouped(DIR.filter(d => d.kind === "person"), byName), {scope:"all", search:"people", loading:!dirLoaded});
  }
  if (current.view === "search") current.scope = "all";
  kioskRender();
}

/* ---------- Keeping your place, and screen readers ----------
   The kiosk starts every screen at the top. In the app, Back returns to the same spot in a
   list, and a redraw (new data, another floor or day) doesn't move the page. Focus follows:
   a new screen's heading, so TalkBack says where you are, or the same button after a redraw. */
const CONTROLS = "button,a[href],input";
const viewNow = () => document.querySelector("main > .view:not(.hidden)");
let shown = current;
render = function(){
  if (!current) return;
  const before = viewNow();
  if (shown && before){
    shown.appTop = before.scrollTop;
    const at = [...before.querySelectorAll(CONTROLS)].indexOf(document.activeElement);
    if (at >= 0 || current !== shown) shown.appFocus = at;
  }
  const same = current === shown, returning = !same && current.appTop != null;
  renderView();
  shown = current;
  if (!same && !returning){
    if (current.view === "detail") addRecent(current.item);
    else if (current.view === "map" && current.bkey) addRecent(buildingItem(current.bkey));
  }
  const view = viewNow(); if (!view) return;
  view.scrollTop = current.appTop || 0;
  document.querySelectorAll(".grouphead,.appdir-head b").forEach(h => { h.setAttribute("role", "heading"); h.setAttribute("aria-level", "3"); });
  const heading = view.id === "v-home" ? $("header h1") : view.querySelector(".app-head h2,.app-map-view .bigroom,#list-title,h2,.bigroom");
  if (heading && heading.classList.contains("bigroom")){ heading.setAttribute("role", "heading"); heading.setAttribute("aria-level", "2"); }
  const lost = !document.activeElement || document.activeElement === document.body || !document.activeElement.isConnected;
  let target = null;
  if (same ? lost && current.appFocus >= 0 : returning && current.appFocus >= 0) target = view.querySelectorAll(CONTROLS)[current.appFocus];
  else if (!same && !["search", "programs", "partner"].includes(current.view) && heading){ heading.tabIndex = -1; target = heading; }
  if (target) target.focus({preventScroll: true});
};

/* ---------- Coming back to the app ----------
   The kiosk's timers don't run while the app is in the background, so check for new data
   and move on to today when it is opened again. */
let lastDay = dayKey(new Date());
function resumed(){
  if (document.hidden) return;
  tick();
  if (window.appData) appData.refreshAll();
  const today = dayKey(new Date());
  if (current && current.view === "calendar" && today !== lastDay){
    if (current.day < today) current.day = null;
    if (current.month < today.slice(0, 7)) current.month = null;
    render();
  }
  lastDay = today;
  renderEvents();
}
document.addEventListener("visibilitychange", resumed);

/* ---------- Events at every campus ----------
   The app reads events-all.json (app-early.js), where a location reads like
   "Hanson Technology Center, H-102 (Fab Lab)", or sometimes "MEND-MC-101C (Jenkins Theatre)".
   Every event opens a page to add it to the phone's calendar or share it, with the map and
   Getting there when its building is known. */
const kioskRoomFromLocation = roomFromLocation;
roomFromLocation = loc => /^(Todd Center\b|TC-)/.test(loc || "") ? kioskRoomFromLocation(loc) : null;
const EVENT_CODES = {MAIN:"main", BECK:"beckwith", MEND:"mendel", HANS:"hanson", WELC:"welch", TODD:"todd"};
function eventPlace(e){
  const loc = (e.location || "").trim(); if (!loc) return null;
  const todd = roomFromLocation(loc);
  if (todd) return {bkey: "todd", room: "TC-" + todd};
  const code = loc.match(/^([A-Z]{4})\s*-\s*(?=\S)/), comma = loc.indexOf(",");
  let bkey, rest;
  if (code && EVENT_CODES[code[1]]){ bkey = EVENT_CODES[code[1]]; rest = loc.slice(code[0].length); }
  else { bkey = buildingKey("", comma < 0 ? loc : loc.slice(0, comma), ""); rest = comma < 0 ? "" : loc.slice(comma + 1).trim(); }
  if (!bkey) return null;
  const named = (rest.match(/\(([^)]+)\)\s*$/) || [])[1] || "", room = rest.replace(/\s*\([^)]*\)\s*$/, "");
  return {bkey, room: /\d/.test(room) ? displayRoom(bkey, room) : (named || room)};
}
const kioskEventRowHTML = eventRowHTML;
eventRowHTML = function(e, i){
  let html = kioskEventRowHTML(e, i).replace(' noroom"', '"').replace('tabindex="-1"', "");
  if (eventPlace(e) && !/class="ev-map"/.test(html)) html = html.replace(/(<div class="ev-loc">[\s\S]*?)(<\/div>)/, `$1<span class="ev-map">${t("events.map")}</span>$2`);
  return html;
};
const eventTimes = e => e.start == null ? t("events.allDay") : e.end != null ? t("events.timeRange", {start: fmtTime(e.start), end: fmtTime(e.end)}) : fmtTime(e.start);
const eventWhen = e => new Date(e.date).toLocaleDateString(locale(), {weekday:"long", month:"long", day:"numeric"}) + ", " + eventTimes(e);
bindEventRows = function(box, list){
  if (!box) return;
  box.querySelectorAll(".ev").forEach(b => b.addEventListener("click", () => {
    const e = list[+b.dataset.ev], p = eventPlace(e) || {bkey: "", room: ""};
    go({view: "detail", item: {kind: "place", event: e, name: e.title, title: eventWhen(e),
      bkey: p.bkey, campus: campusOf("", p.bkey), buildingName: BUILDING_NAME[p.bkey] || "", room: p.room}});
  }));
};
/* The kiosk doesn't keep an event's own web page, so look it up in the calendar data. */
function eventURL(e){
  if (!window.appData) return "";
  const day = dayKey(new Date(e.date));
  const hit = [...appData.list("events.json"), ...appData.list("upcoming.json")]
    .find(x => x.date === day && x.title === e.title && (x.location || "") === e.location && parseTime(x.start) === e.start);
  return hit && /^https:\/\//.test(hit.url || "") ? hit.url : "";
}
/* LMC's clock time as an exact moment, whatever time zone the phone is set to. */
function lmcTime(date, mins){
  const utc = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 0, mins);
  const offset = at => {
    const p = {};
    new Intl.DateTimeFormat("en-US", {timeZone:"America/Detroit", hourCycle:"h23", year:"numeric", month:"numeric", day:"numeric", hour:"numeric", minute:"numeric"})
      .formatToParts(at).forEach(x => { p[x.type] = +x.value; });
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - at;
  };
  return utc - offset(utc - offset(utc));
}
function calendarEntry(e){
  const d = new Date(e.date), allDay = e.start == null, day = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  let end = e.end == null ? e.start + 60 : e.end;
  if (end <= e.start) end += 24 * 60;   // ends after midnight
  return {title: e.title, location: e.location ? e.location + ", Lake Michigan College" : "Lake Michigan College",
    description: [e.details, eventURL(e)].filter(Boolean).join("\n\n"), allDay,
    begin: allDay ? day : lmcTime(d, e.start), end: allDay ? day + 864e5 : lmcTime(d, end)};
}
const native = cap && cap.registerPlugin ? cap.registerPlugin("LmcActions") : null;   // LmcActionsPlugin.java
async function addToCalendar(e){
  const c = calendarEntry(e);
  try { if (!native) throw new Error("no native actions"); await native.addEvent(c); }
  catch (err){   // no calendar app: Google Calendar's page, filled in
    const stamp = ms => new Date(ms).toISOString().replace(/[-:]|\.\d+/g, "").slice(0, c.allDay ? 8 : 16);
    location.href = "https://calendar.google.com/calendar/render?" + new URLSearchParams({action:"TEMPLATE", text:c.title,
      dates: stamp(c.begin) + "/" + stamp(c.end), location:c.location, details:c.description});
  }
}
async function shareEvent(e, button){
  const text = [e.title, eventWhen(e), e.location ? e.location + ", Lake Michigan College" : "Lake Michigan College", eventURL(e)].filter(Boolean).join("\n");
  try { if (!native) throw new Error("no native actions"); await native.share({title: e.title, text}); }
  catch (err){
    try { await navigator.clipboard.writeText(text); button.lastChild.textContent = t("app.act.copied"); }
    catch (_){ console.warn("Share:", err.message || err); }
  }
}

/* ---------- Calendar: choose a place ----------
   One choice for each building or campus that has events coming up. Events with no place
   (a college closing, a deadline) apply to everyone, so they always show. */
let evFilter = "";
const kioskEventsByDay = eventsByDay;
eventsByDay = function(){
  const r = kioskEventsByDay();
  if (evFilter) Object.keys(r.map).forEach(k => { r.map[k] = r.map[k].filter(e => !e.location || (eventPlace(e) || {}).bkey === evFilter); });
  return r;
};
const allPlacesEmpty = STRINGS.en["cal.dayEmpty"];
const kioskRenderCalendar = renderCalendar;
renderCalendar = function(){
  const today = dayKey(new Date()), count = {};
  Object.entries(kioskEventsByDay().map).forEach(([day, list]) => {
    if (day >= today) list.forEach(e => { const p = eventPlace(e); if (p) count[p.bkey] = (count[p.bkey] || 0) + 1; });
  });
  if (!count[evFilter]) evFilter = "";
  STRINGS.en["cal.dayEmpty"] = evFilter ? t("app.cal.dayEmpty", {place: esc(BUILDING_NAME[evFilter])}) : allPlacesEmpty;
  kioskRenderCalendar();
  // Drawn by app.css, so voice control matches the day alone; the day's label already says how many.
  document.querySelectorAll("#cal .cnt").forEach(n => { n.dataset.n = n.textContent; n.textContent = ""; });
  linkPromo();
  const keys = Object.keys(count).sort((a, b) => count[b] - count[a]);
  let box = $("#app-cal-filter");
  if (!box){
    $("#cal").insertAdjacentHTML("beforebegin", `<div class="chips" id="app-cal-filter" role="group" aria-label="${esc(t("app.cal.filter"))}"></div>`);
    box = $("#app-cal-filter");
  }
  box.classList.toggle("hidden", keys.length < 2);
  box.innerHTML = ["", ...keys].map(k => `<button class="chip" data-k="${k}" aria-pressed="${k === evFilter}">${esc(k ? BUILDING_NAME[k] : t("app.cal.all"))}</button>`).join("");
  box.querySelectorAll("[data-k]").forEach(b => b.addEventListener("click", () => { evFilter = b.dataset.k; render(); }));
};

/* Redraw what's on screen with the app's wording. */
renderEvents();
renderHomePlaces();
if (current && current.view !== "home") render();
})();
