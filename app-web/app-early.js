/* =========================================================
   ANDROID APP: EARLY SET-UP
   Loaded in <head>, before data.js, and only inside the Android app.

   The kiosk asks for directory.json, events.json and upcoming.json next to
   index.html. In the app, that request is answered at once from the newest copy
   on the phone (the last one downloaded, or the one built into the app). The live
   site (APP_DATA_SITES in app-data.js) is then checked in the background, and the
   screen is redrawn only if it has something newer. So the app opens straight
   away on a slow connection, or none.

   Events come from events-all.json and upcoming-all.json (every campus), which the
   kiosk's calendar Actions write next to the board's Todd Center lists. If the app
   was built without those, the Todd Center lists are better than nothing.
   ========================================================= */
(function(){
  "use strict";
  const FILES = {   // what the kiosk asks for: the live file, and the kiosk function that reads it
    "directory.json": {live: "directory.json",    list: "entries", load: "loadDirectory"},
    "events.json":    {live: "events-all.json",   list: "events",  load: "loadEvents"},
    "upcoming.json":  {live: "upcoming-all.json", list: "events",  load: "loadUpcoming"}
  };
  const SITES = typeof APP_DATA_SITES !== "undefined" && Array.isArray(APP_DATA_SITES) ? APP_DATA_SITES : [];
  const TIMEOUT = 8000;        // per site, including the download itself
  const MIN_GAP = 60 * 1000;   // don't ask the live site for the same file more than once a minute
  const SAVE = "lmcApp.data.";
  const baseFetch = window.fetch.bind(window);
  const state = {};
  Object.keys(FILES).forEach(f => state[f] = {copy: null, first: null, busy: false, failed: false, tried: 0});

  /* Checks a file before it is used or saved: a half-finished or error page must never replace good data. */
  function parse(file, text){
    try {
      const json = JSON.parse(text), list = json[FILES[file].list];
      if (!Array.isArray(list) || (file === "directory.json" && !list.length)) return null;
      return {text, json, at: Date.parse(json.updated) || 0};
    } catch (_){ return null; }
  }
  async function builtIn(file){
    for (const name of new Set([FILES[file].live, file])){
      try {
        const res = await baseFetch(name, {cache: "no-store"});
        const copy = res.ok && parse(file, await res.text());
        if (copy) return copy;
      } catch (_){ /* try the next name */ }
    }
    return null;
  }
  function saved(file){
    try { return parse(file, localStorage.getItem(SAVE + file) || ""); } catch (_){ return null; }
  }
  /* The newest copy on the phone. An app update can bring a newer one than was last downloaded. */
  function onPhone(file){
    const s = state[file];
    return s.first || (s.first = builtIn(file).then(b => {
      const d = saved(file);
      if (!s.copy) s.copy = d && (!b || d.at >= b.at) ? d : b;
    }));
  }
  async function live(file){
    for (const site of SITES){
      const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), TIMEOUT);
      try {
        const res = await baseFetch(site + FILES[file].live + "?_=" + Date.now(), {cache: "no-store", signal: ctl.signal});
        const copy = res.ok && parse(file, await res.text());
        if (copy) return copy;
      } catch (_){ /* offline or slow: try the next site */ }
      finally { clearTimeout(timer); }
    }
    return null;
  }
  async function refresh(file){
    const s = state[file];
    if (s.busy || Date.now() - s.tried < MIN_GAP) return;
    s.busy = true; s.tried = Date.now();
    await onPhone(file);
    const next = await live(file);
    s.busy = false; s.tried = Date.now(); s.failed = !next;
    if (next && (!s.copy || (next.at >= s.copy.at && next.text !== s.copy.text))){
      s.copy = next;
      try { localStorage.setItem(SAVE + file, next.text); } catch (_){ /* storage full: keep it for this visit */ }
      if (typeof window[FILES[file].load] === "function") window[FILES[file].load]();
    } else if (file !== "directory.json" && typeof window.renderEvents === "function") window.renderEvents();
  }

  window.fetch = async function(input, init){
    const file = typeof input === "string" && (input.match(/^(directory|events|upcoming)\.json(?=\?|$)/) || [])[0];
    if (!file) return baseFetch(input, init);
    await onPhone(file);
    refresh(file);   // in the background; not awaited
    const copy = state[file].copy;
    return copy ? new Response(copy.text, {headers: {"content-type": "application/json"}}) : baseFetch(input, init);
  };

  window.appData = {
    refreshAll(){ Object.keys(FILES).forEach(refresh); },
    busy: file => state[file].busy,
    /* The date of the copy in use, if the last check of the live site failed; otherwise null. */
    offlineSince: file => state[file].failed && state[file].copy && state[file].copy.at ? new Date(state[file].copy.at) : null,
    list: file => state[file].copy ? state[file].copy.json[FILES[file].list] : []
  };
})();
