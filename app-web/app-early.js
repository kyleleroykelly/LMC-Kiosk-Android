/* =========================================================
   ANDROID APP: EARLY SET-UP
   Loaded in <head>, before data.js, and only inside the Android app.
   ========================================================= */
(function(){
  "use strict";
  /* Live data: the kiosk asks for directory.json, events.json and upcoming.json
     next to index.html. In the app those are the copies built in, so ask the live
     site first (APP_DATA_SITES in app-data.js) and fall back to the built-in copy. */
  const LIVE = /^(directory|events|upcoming)\.json(\?|$)/;
  const SITES = typeof APP_DATA_SITES !== "undefined" && Array.isArray(APP_DATA_SITES) ? APP_DATA_SITES : [];
  const baseFetch = window.fetch.bind(window);
  async function tryLive(url, init){
    for (const site of SITES){
      const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 8000);
      try {
        const res = await baseFetch(site + url, {...(init || {}), signal: ctl.signal});
        if (res.ok) return res;
      } catch (_){ /* offline or slow: try the next site */ }
      finally { clearTimeout(timer); }
    }
    return null;
  }
  /* The app shows events at every campus: events-all.json and upcoming-all.json, which the
     kiosk's calendar Actions write next to the board's Todd Center lists. If those can't be
     read, the Todd Center lists are better than nothing. */
  const ALL_CAMPUSES = /^(events|upcoming)\.json/;
  async function tryBuiltIn(url, init){
    try { const res = await baseFetch(url, init); return res.ok ? res : null; } catch (_){ return null; }
  }
  window.fetch = async function(input, init){
    if (typeof input === "string" && LIVE.test(input)){
      if (ALL_CAMPUSES.test(input)){
        const all = input.replace(ALL_CAMPUSES, "$1-all.json");
        const res = await tryLive(all, init) || await tryBuiltIn(all, init);
        if (res) return res;
      }
      const res = await tryLive(input, init);
      if (res) return res;
    }
    return baseFetch(input, init);
  };
})();
