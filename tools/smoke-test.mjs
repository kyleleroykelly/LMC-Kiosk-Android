// Opens the built app (www/) in Chromium at phone and tablet sizes, pretending to be inside
// the Android app, and walks through the main screens. Also opens it as the kiosk board
// (not in the app) to make sure the board looks and behaves as before.
// Also checks accessibility, large text, slow connections and calendar times.
// Fails on any page error or missing piece. Screenshots go to shots/ (set SHOTS=0 to skip).
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {createRequire} from "node:module";
import {chromium} from "playwright";

const AXE = createRequire(import.meta.url).resolve("axe-core/axe.min.js");

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const www = path.join(root, "www"), shots = path.join(root, "shots");
const takeShots = process.env.SHOTS !== "0";
if (!fs.existsSync(path.join(www, "index.html"))) { console.error("Run npm run assemble first."); process.exit(1); }
if (takeShots) fs.mkdirSync(shots, {recursive: true});

const TYPES = {".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".jpg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml", ".webp": "image/webp", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json"};
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const f = path.join(www, p === "/" ? "index.html" : p);
  if (!f.startsWith(www) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, {"content-type": TYPES[path.extname(f)] || "application/octet-stream"});
  fs.createReadStream(f).pipe(res);
});
await new Promise(r => server.listen(0, "127.0.0.1", r));
const url = `http://127.0.0.1:${server.address().port}/`;

// The browser that came with this machine, if any, else Playwright's own.
const exe = ["/opt/pw-browsers/chromium"].find(p => fs.existsSync(p));
const browser = await chromium.launch(exe ? {executablePath: exe} : {});
const failures = [];
const check = (ok, msg) => { if (!ok) failures.push(msg); };

// Near the Hanson Technology Center: on the campus map, a short walk from everything.
const GEO = {latitude: 42.0955, longitude: -86.3925, accuracy: 20};
const SIZES = [
  {name: "phone", viewport: {width: 412, height: 915}, isMobile: true, hasTouch: true},
  {name: "phone-sideways", viewport: {width: 915, height: 412}, isMobile: true, hasTouch: true},
  {name: "tablet", viewport: {width: 1280, height: 800}, isMobile: true, hasTouch: true},
  {name: "tablet-upright", viewport: {width: 800, height: 1280}, isMobile: true, hasTouch: true}
];

async function open(opts, inApp, position = GEO, live = r => r.abort()){
  const ctx = await browser.newContext({...opts, deviceScaleFactor: 1, ...(position ? {geolocation: position, permissions: ["geolocation"]} : {})});
  if (!position) await ctx.addInitScript(() => {
    // Simulate a user who denies permission. No route should assume a campus.
    navigator.geolocation.watchPosition = (_ok, fail) => { setTimeout(() => fail({code:1}), 0); return 1; };
    navigator.geolocation.clearWatch = () => {};
  });
  // Live data would come from the internet; the test uses the copies in www/.
  await ctx.route(/github\.io\//, live);
  // Deterministic fixture mirrors the program finder's actual markup (including
  // its kiosk-oriented QR and CTA), while keeping the smoke test offline.
  const programs = "https://jmbenak71.github.io/lmc-programs/";
  await ctx.route(programs + "**", r => {
    const u = new URL(r.request().url());
    if (u.pathname.endsWith("/programs/sample.html")) return r.fulfill({contentType:"text/html", body:
      `<!doctype html><html><head><title>Sample program</title></head><body><h1>Sample program</h1><a class="cta" href="https://www.lakemichigancollege.edu/form/contact-an-advisor">Contact an advisor</a><div class="apply"><img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='40'%3E%3Crect width='40' height='40' fill='black'/%3E%3C/svg%3E" alt="QR code to the program page"><div><p>Scan the code to take this page with you, then start your application with LMC Admissions.</p><a class="cta" href="https://www.lakemichigancollege.edu/admissions">Start application</a></div></div><a href="https://lakemichigancollege26-27.catalog.prod.coursedog.com/courses/CIS118" target="_blank">View in the LMC catalog</a><a href="mailto:admissions@lakemichigancollege.edu">Email admissions</a><a class="pdf" href="../pdf/sample.pdf">Download PDF</a></body></html>`});
    if (u.pathname.endsWith("/pdf/sample.pdf")) return r.fulfill({status:204});
    return r.fulfill({contentType:"text/html", body:'<!doctype html><html><head><title>Programs</title></head><body><h1>Programs</h1><input id="site-q"><a href="programs/sample.html">Sample program</a></body></html>'});
  });
  await ctx.route("https://www.lakemichigancollege.edu/admissions", r => r.fulfill({status:204}));
  if (inApp) await ctx.addInitScript(() => { 
    // As the native side presents itself, with the app's own plugin answering (LmcActionsPlugin.java).
    window.sentToPhone = [];
    const method = name => ({name, rtype: "promise"});
    window.Capacitor = {isNativePlatform: () => true, getPlatform: () => "android",
      PluginHeaders: [{name: "LmcActions", methods: [method("addEvent"), method("share")]}],
      nativePromise: async (plugin, name, data) => { sentToPhone.push({plugin, name, ...data}); }};
  });
  const page = await ctx.newPage();
  const errors = [], requested = [];
  page.on("request", r => requested.push(new URL(r.url()).pathname));
  page.on("pageerror", e => errors.push(String(e)));
  page.on("console", m => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.goto(url);
  return {ctx, page, errors, requested};
}
/* Accessibility: axe's WCAG A and AA rules, nothing wider than the screen, nothing tiny to tap.
   The program finder's own page (in a frame) belongs to another site and isn't checked. */
async function accessible(page, tag){
  if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({path: AXE});
  const found = await page.evaluate(async () => {
    const r = await axe.run({exclude: ["iframe"]}, {iframes: false, resultTypes: ["violations"], runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]});
    const out = r.violations.map(v => `${v.id}: ${v.nodes.slice(0, 3).map(n => n.target.join(" ") + " " + (n.any[0]?.message || "")).join(" | ")}`);
    const view = document.querySelector("main > .view:not(.hidden)");
    if (view.scrollWidth > view.clientWidth + 1) out.push("wider than the screen by " + (view.scrollWidth - view.clientWidth));
    document.querySelectorAll("main > .view:not(.hidden) :is(button,a[href],input),footer button").forEach(b => {
      const q = b.getBoundingClientRect();
      if (b.offsetParent && !b.closest(".info dd") && (q.height < 43.5 || q.width < 40)) out.push(`small target ${b.id || b.className} "${b.textContent.trim().slice(0, 20)}" ${Math.round(q.width)}x${Math.round(q.height)}`);
    });
    return [...new Set(out)];
  });
  found.forEach(f => failures.push(tag("accessibility: " + f)));
}
const shot = async (page, name) => { if (takeShots) await page.screenshot({path: path.join(shots, name + ".png")}); };

async function walkThrough(size){
  const {ctx, page, errors, requested} = await open(size, true);
  const tag = s => `[${size.name}] ${s}`;
  await page.waitForSelector(".tile");
  check(await page.$eval("html", h => h.classList.contains("in-app")), tag("not in app mode"));
  check(!(await page.isVisible("#attract")), tag("start screen showing"));
  check(!(await page.isVisible("#welcome")), tag("Welcome screen button showing"));
  check(await page.locator("header h1").textContent() === "LMC - Directions and Information", tag("not campus-neutral header"));
  // The One LMC emblem sits at the left of the title bar, where the launch intro lands it.
  await page.waitForFunction(() => document.querySelector("header .app-emblem")?.complete, null, {timeout: 5000})
    .catch(() => failures.push(tag("emblem image didn't load")));
  const emb = await page.evaluate(() => {
    const e = document.querySelector("header .app-emblem"), h = document.querySelector("header h1");
    if (!e) return null;
    const r = e.getBoundingClientRect(), t = h.getBoundingClientRect();
    const target = appEmblemTarget(), hidden = getComputedStyle(e).visibility === "hidden";
    appEmblemLanded();
    return {r, t, target, hidden, shown: getComputedStyle(e).visibility === "visible", natural: e.naturalWidth};
  });
  check(emb && emb.natural > 0, tag("no One LMC emblem in the title bar"));
  if (emb){
    check(emb.r.right <= emb.t.left && emb.r.left < 40 && emb.r.width >= 28 && Math.abs(emb.r.width - emb.r.height) < 2, tag("emblem not square at the left of the title"));
    check(emb.target && Math.abs(emb.target.x - emb.r.left) < 1 && Math.abs(emb.target.w - emb.r.width) < 1 && emb.target.vw > 0, tag("appEmblemTarget() doesn't report where the emblem is"));
    check(emb.hidden && emb.shown, tag("emblem doesn't hide while flying and show on landing"));
  }
  check(await page.locator("#v-home .quick").count() === 0, tag("Todd Center shortcuts still showing"));
  check(await page.isVisible("#app-search"), tag("no search on Home"));
  check(await page.evaluate(() => score({name:"Test Name", bkey:"todd", campus:BH}, "name") === score({name:"Test Name", bkey:"southhaven", campus:"South Haven Campus"}, "name")), tag("Todd Center search preference persists"));
  await shot(page, size.name + "-1-home");
  check(requested.some(p => p.endsWith("/events-all.json")), tag("didn't read the all-campus events (events-all.json)"));

  await page.click('[data-go="people"]');
  await page.waitForSelector("#list .row");
  check(!(await page.isVisible("#scope")), tag("Todd Center / All of LMC switch showing"));
  check(await page.$eval("#list", l => !!l.querySelector(".grouphead")), tag("people list isn't all of LMC"));
  await shot(page, size.name + "-2-people");
  await accessible(page, s => tag("people: " + s));
  // Back returns to the same place in a long list.
  await page.evaluate(() => { document.querySelector("#v-list").scrollTop = 3000; });
  await page.locator("#list .row").nth(60).click();
  await page.waitForSelector(".app-head");
  check(await page.evaluate(() => document.activeElement.matches(".app-head h2") && document.querySelector("#v-detail").scrollTop === 0), tag("a new page doesn't start at its name"));
  await page.click("#back");
  check(await page.evaluate(() => document.querySelector("#v-list").scrollTop > 1000 && document.activeElement.matches("#list .row")), tag("Back lost the place in the list"));
  await page.evaluate(() => { document.querySelector("#v-list").scrollTop = 0; });

  await page.click("#list .row");
  await page.waitForSelector("#detail .appdir");
  const who = await page.evaluate(() => ({name: current.item.name, first: document.querySelector("#detail .dleft").firstElementChild.querySelector("h2")?.textContent, mail: document.querySelector('.app-act[href^="mailto:"]')?.textContent.trim()}));
  check(who.first === who.name, tag("a person's page doesn't start with their name"));
  check(who.mail === "Email", tag("no Email button"));
  await page.click(".app-act[aria-pressed]");
  check(await page.getAttribute(".app-act[aria-pressed]", "aria-pressed") === "true", tag("Save didn't save"));
  await page.waitForFunction(() => /away|You're near/.test(document.querySelector(".appdir-dist")?.textContent || ""), null, {timeout: 10000})
    .catch(() => failures.push(tag("no distance on the Getting there card")));
  const href = await page.getAttribute(".appdir-go", "href");
  check(/google\.com\/maps\/dir\/\?api=1&destination=[\d.-]+,[\d.-]+&travelmode=walking/.test(href || ""), tag("bad directions link " + href));
  await shot(page, size.name + "-3-person");
  await accessible(page, s => tag("person: " + s));

  await page.click("#home");
  check((await page.locator("#app-places .app-place").first().textContent()).includes(who.name), tag("saved person not on Home"));
  await shot(page, size.name + "-1-home-saved");
  await accessible(page, s => tag("home: " + s));
  await page.click("#app-places-all");
  check(await page.locator("#list .row").count() === 2, tag("Saved & recent should list the two people opened"));
  await accessible(page, s => tag("saved: " + s));
  await page.click("#list-more");
  check(await page.locator("#list .row").count() === 1, tag("Clear recent places should leave the saved one"));

  await page.click("#home");
  await page.click('[data-go="offices"]');
  await page.waitForSelector("#list .row");
  check(await page.locator("#list").textContent().then(s => /Todd Center/.test(s) && /Main Bldg|Hanson Tech/.test(s)), tag("offices not across LMC"));
  await shot(page, size.name + "-4-offices");

  await page.click("#home");
  await page.click('[data-go="campus"]');
  await page.waitForSelector('[data-choice="niles"]');
  check(await page.locator('[data-choice="southhaven"]').count() === 1, tag("campus directory missing South Haven"));
  check(await page.locator('[data-choice="campus"]').count() === 1 && await page.locator('[data-choice="main"]').count() === 1, tag("maps missing from Buildings & maps"));
  await shot(page, size.name + "-4-buildings");
  await accessible(page, s => tag("buildings: " + s));
  await page.click('[data-choice="niles"]');
  await page.waitForSelector("#detail .appdir");
  check((await page.locator("#detail .plate").textContent()).includes("Bertrand Innovation Center"), tag("wrong building destination"));
  check(/travelmode=driving/.test(await page.getAttribute(".appdir-go","href") || ""), tag("far-away directions should drive"));

  await page.click("#home");
  await page.click('[data-go="campus"]');
  await page.click('[data-choice="campus"]');
  await page.waitForSelector(".pin.me", {timeout: 10000}).catch(() => failures.push(tag("no location dot on the campus map")));
  check(!(await page.$(".mapcard .pin.yah")), tag("kiosk star still on the campus map"));
  await shot(page, size.name + "-5-campus-map");
  await page.click("#back");
  await page.click('[data-choice="main"]');
  check(!(await page.locator("#detail").textContent()).includes("north of the Todd Center"), tag("directions still start at Todd"));
  check(await page.locator(".ft[data-floor]").count() === 3, tag("Main Building floor tabs not available"));
  await page.click('.ft[data-floor="2"]');
  check((await page.locator('.ft[data-floor="2"]').getAttribute("aria-pressed")) === "true", tag("couldn't select a building floor"));
  await shot(page, size.name + "-5-building-map");
  await accessible(page, s => tag("building map: " + s));

  // A person with no recorded building must not be sent to the Todd Center.
  await page.evaluate(() => go({view:"detail", item:{kind:"person",name:"Unlisted location test"}}));
  check((await page.locator("#detail .plate").textContent()).includes("Location not listed"), tag("unlisted location was assigned a building"));
  check(await page.locator("#detail .appdir").count() === 0, tag("unlisted location got directions"));

  await page.click("#home");
  await page.click('[data-go="people"]');
  await page.click("#list-search");
  await page.waitForSelector("#appq");
  check(!(await page.isVisible("#sscope")), tag("search switch showing"));
  check(!(await page.isVisible("#kbd")), tag("on-screen keyboard showing"));
  await page.fill("#appq", "kel");
  await page.waitForSelector("#results .row").catch(() => failures.push(tag("search found nothing for 'kel'")));
  check((await page.inputValue("#appq")) === "kel", tag("search box lost its text"));
  await shot(page, size.name + "-6-search");
  await accessible(page, s => tag("search: " + s));
  // Home's search finds people, rooms and buildings together.
  await page.click("#home");
  await page.click("#app-search");
  check(await page.evaluate(() => document.activeElement.id === "appq"), tag("search box isn't ready to type in"));
  await page.fill("#appq", "hanson");
  check((await page.locator("#results .row").first().textContent()).includes("Hanson Technology Center"), tag("building isn't the first match for its own name"));
  const kinds = await page.evaluate(() => { const k = q => new Set(ALL.filter(SEARCH.all.match).filter(i => score(i, q) >= 0).map(i => i.kind)); return [...new Set([...k("hanson"), ...k("kel"), ...k("financial")])]; });
  check(["person", "office", "building"].every(k => kinds.includes(k)), tag("Home search covers only " + kinds));
  await page.locator("#results .row").first().click();
  await page.waitForSelector(".app-map-view");

  await page.click("#home");
  await page.click('[data-go="calendar"]');
  await page.waitForSelector(".calgrid");
  await shot(page, size.name + "-7-calendar");
  await accessible(page, s => tag("calendar: " + s));
  // A fixed set of events, so the checks don't depend on what's on this week.
  const today = await page.evaluate(() => {
    const key = dayKey(new Date()), date = new Date().toDateString(), e = (title, location, start = 600, end = 660) => ({key, date, start, end, title, location, details: ""});
    calendarDates = [key]; EVENTS = [e("Closed", "", null, null), e("Play", "MEND-MC-101C (Jenkins Theatre)"), e("Class", "Main Building, L-310"), e("Late show", "Todd Center, TC-1303", 1380, 30)];
    render(); return key;
  });
  check(await page.locator("#cal-day .ev").count() === 4 && await page.locator("#cal-day .ev-map").count() === 3, tag("events not listed, or missing their Map badge"));
  await page.click('#app-cal-filter [data-k="mendel"]');
  check(await page.locator("#cal-day .ev").count() === 2, tag("place filter should leave the play and the closing"));
  await shot(page, size.name + "-7-calendar-filter");
  await page.locator("#cal-day .ev").nth(1).click();
  await page.waitForSelector("#detail .appdir");
  check(await page.locator(".app-act").count() === 2 && (await page.locator("#detail .plate").textContent()).includes("MC-101C"), tag("event page is missing its buttons or room"));
  await shot(page, size.name + "-7-event");
  await accessible(page, s => tag("event: " + s));

  await page.click("#home");
  await page.click('[data-go="programs"]');
  const programs = page.frameLocator("#prog-frame");
  await programs.getByRole("link", {name:"Sample program"}).click();
  await programs.getByRole("heading", {name:"Sample program"}).waitFor();
  check(await programs.getByAltText("QR code to the program page").count() === 0, tag("program QR still rendered"));
  check(await programs.getByRole("link", {name:"Open program page in browser"}).isVisible(), tag("program browser action missing"));
  check(await programs.getByRole("link", {name:"Contact an advisor"}).isVisible(), tag("advisor action hidden"));
  check(await programs.getByRole("link", {name:"Download PDF"}).isVisible(), tag("PDF action hidden"));
  check(await programs.getByRole("link", {name:"View in the LMC catalog"}).isVisible(), tag("catalog action hidden"));
  await shot(page, size.name + "-8-program");
  const external = page.waitForRequest(r => r.url() === "https://www.lakemichigancollege.edu/admissions");
  await programs.getByRole("link", {name:"Start application"}).click({noWaitAfter:true});
  check((await external).frame() === page.mainFrame(), tag("Admissions not handed off from the top frame"));

  // Large text (Android's biggest setting is 200%): everything still fits across the screen.
  await page.click("#home");
  await page.addStyleTag({content: "html{font-size:200%}"});
  for (const [name, go] of [["home", "goHome()"], ["people", 'go({view:"people"})'], ["person", 'go({view:"detail", item:ALL.find(i => i.kind === "person" && i.phone && i.email && i.room)})'],
    ["buildings", 'go({view:"campus"})'], ["search", 'query = "kel"; go({view:"search", filter:"all"})'], ["calendar", 'go({view:"calendar"})']]){
    await page.evaluate(go);
    const over = await page.evaluate(() => { const v = document.querySelector("main > .view:not(.hidden)"); return {wide: v.scrollWidth - v.clientWidth, tall: v.clientHeight, doc: Math.max(document.documentElement.scrollWidth, ...[...document.querySelectorAll(".app,header>*,footer .nb,main>.view:not(.hidden) :is(.row,.tile,.app-act,.calcard,.searchbox,.search-launch,.ev)")].map(e => e.getBoundingClientRect().right)) - innerWidth}; });
    check(over.wide <= 1 && over.doc <= 1, tag(`large text: ${name} is wider than the screen by ${Math.round(Math.max(over.wide, over.doc))}`));
    check(over.tall >= innerHeightShare(size), tag(`large text: ${name} has only ${over.tall}px left to scroll in`));
    await shot(page, `${size.name}-9-large-${name}`);
  }

  for (const e of errors) failures.push(tag("page error: " + e));
  await ctx.close();
}
const innerHeightShare = size => size.viewport.height * .35;

/* Data: the app must open at once from the copy on the phone, then pick up anything newer. */
async function liveData(){
  // A connection that accepts the request and never answers.
  {
    const {ctx, page, errors} = await open(SIZES[0], true, null, () => {});
    await page.waitForFunction(() => dirLoaded && eventsLoaded, null, {timeout: 3000}).catch(() => failures.push("[data] waited for a connection that never answers"));
    for (const e of errors) failures.push("[data] page error: " + e);
    await ctx.close();
  }
  // Newer data on the live site, then an older copy, which must not replace it.
  {
    let stamp = "2099-01-01T00:00:00Z", name = "Zz Newperson", asked = 0;
    const {ctx, page, errors} = await open(SIZES[0], true, null, r => {
      if (!/directory\.json/.test(r.request().url())) return r.abort();
      asked++;
      r.fulfill({contentType: "application/json", headers: {"access-control-allow-origin": "*"}, body: JSON.stringify({updated: stamp, entries: [{name, title: "Tester", campus: "Benton Harbor Campus", building: "Main Building", room: "L-310", email: "", phone: "269-555-0100 1234"}]})});
    });
    await page.waitForFunction(() => DIR.length === 1 && DIR[0].name === "Zz Newperson", null, {timeout: 5000}).catch(() => failures.push("[data] newer directory not picked up"));
    check(await page.evaluate(() => { go({view:"detail", item: DIR[0]}); return document.querySelector('.app-act[href^="tel:"]')?.getAttribute("href"); }) === "tel:+12695550100,1234", "[data] extension not dialed after the number");
    stamp = "2001-01-01T00:00:00Z"; name = "Old copy";
    // Coming back to the app after a while checks again.
    const before = asked;
    await page.evaluate(() => { const real = Date.now(); Date.now = () => real + 10 * 60 * 1000; document.dispatchEvent(new Event("visibilitychange")); });
    await page.waitForTimeout(500);
    check(asked > before, "[data] coming back to the app didn't check for new data");
    check(await page.evaluate(() => DIR[0].name) === "Zz Newperson", "[data] an older copy replaced a newer one");
    await page.reload();
    await page.waitForFunction(() => dirLoaded);
    check(await page.evaluate(() => DIR[0].name) === "Zz Newperson", "[data] downloaded directory not kept for next time");
    for (const e of errors) failures.push("[data] page error: " + e);
    await ctx.close();
  }
}

/* What the phone's own calendar and share sheet are given: LMC's time, whatever zone the phone is in. */
async function eventActions(){
  const {ctx, page, errors} = await open({...SIZES[0], timezoneId: "America/Los_Angeles"}, true, null);
  const out = await page.evaluate(async () => {
    const open = e => go({view:"detail", item:{kind:"place", event:e, name:e.title, title:"", bkey:"", room:""}});
    const press = async n => { document.querySelectorAll(".app-act")[n].click(); await new Promise(r => setTimeout(r, 50)); };
    const e = {date: new Date(2026, 6, 4).toDateString(), start: 600, end: 660, title: "Summer", location: "Somewhere", details: ""};
    open(e); await press(0); await press(1);
    open({...e, date: new Date(2026, 11, 21).toDateString(), start: 1380, end: 30}); await press(0);
    open({...e, start: null, end: null}); await press(0);
    return sentToPhone;
  });
  const iso = n => new Date(n).toISOString();
  check(out.length === 4, "[events] native actions not called: " + JSON.stringify(out));
  if (out.length === 4){
    check(iso(out[0].begin) === "2026-07-04T14:00:00.000Z" && iso(out[0].end) === "2026-07-04T15:00:00.000Z", "[events] wrong summer time " + iso(out[0].begin));
    check(/Summer\nSaturday, July 4, 10:00 AM to 11:00 AM\nSomewhere/.test(out[1].text), "[events] shared text: " + out[1].text);
    check(iso(out[2].begin) === "2026-12-22T04:00:00.000Z" && iso(out[2].end) === "2026-12-22T05:30:00.000Z", "[events] wrong winter or after-midnight time");
    check(out[3].allDay && iso(out[3].begin) === "2026-07-04T00:00:00.000Z" && iso(out[3].end) === "2026-07-05T00:00:00.000Z", "[events] wrong all-day event");
  }
  for (const e of errors) failures.push("[events] page error: " + e);
  await ctx.close();
}

// No GPS permission: keep the map chooser and destination link usable and
// don't select a building, a current-position pin or a mode of travel.
async function noGPS(){
  const {ctx, page, errors} = await open(SIZES[0], true, null);
  await page.click('[data-go="campus"]');
  await page.click('[data-choice="campus"]');
  check(await page.locator(".pin.yah,.pin.me").count() === 0, "[no GPS] invented a position");
  await page.click("#back");
  await page.click('[data-choice="hanson"]');
  await page.waitForFunction(() => document.querySelector(".appdir-dist")?.textContent.includes("Location is off"));
  check(!(await page.locator(".appdir-go").getAttribute("href")).includes("travelmode="), "[no GPS] assumed mode of travel");
  check(!(await page.locator("#detail .plate").textContent()).includes("Todd Center"), "[no GPS] Hanson plan assumes Todd");
  for (const e of errors) failures.push("[no GPS] page error: " + e);
  await ctx.close();
}

// The board: no app mode, start screen showing, nothing from app/ loaded.
async function board(){
  const appRequests = [];
  const {ctx, page, errors} = await open({viewport: {width: 1280, height: 720}}, false);
  page.on("request", r => { if (/\/app\//.test(r.url())) appRequests.push(r.url()); });
  await page.reload();
  await page.waitForSelector(".tile", {state: "attached"});
  check(!(await page.$eval("html", h => h.classList.contains("in-app"))), "[board] in app mode");
  check(await page.isVisible("#attract"), "[board] start screen not showing");
  check(appRequests.length === 0, "[board] loaded app files: " + appRequests.join(", "));
  await shot(page, "board-1-start");
  await page.click("#a-start", {force: true});   // it pulses, so it is never "stable"
  await page.waitForTimeout(700);                // the board ignores touches just after the start screen closes
  check((await page.locator("header h1").textContent()) === "Todd Center", "[board] header changed");
  check(!(await page.$(".app-emblem")), "[board] One LMC emblem on the board");
  check(await page.locator("#v-home .quick button").count() === 3, "[board] quick buttons changed");
  await page.click('[data-go="people"]');
  await page.waitForSelector("#list .row");
  await page.click("#list .row");
  await page.waitForSelector("#detail .plate");
  check(!(await page.$(".appdir")), "[board] app card on the board");
  await shot(page, "board-2-person");
  await page.click("#home");
  await page.click('[data-go="programs"]');
  const programs = page.frameLocator("#prog-frame");
  await programs.getByRole("link", {name:"Sample program"}).click();
  await programs.getByRole("heading", {name:"Sample program"}).waitFor();
  check(await programs.getByAltText("QR code to the program page").isVisible(), "[board] program QR removed");
  check(!(await programs.locator('a[href="https://www.lakemichigancollege.edu/admissions"]').isVisible()), "[board] kiosk-only hidden application link now visible");
  for (const e of errors) failures.push("[board] page error: " + e);
  await ctx.close();
}

// Each part has its own browser context, so they can run side by side.
const parts = [...SIZES.map(s => [s.name, () => walkThrough(s)]), ["data", liveData], ["events", eventActions], ["no GPS", noGPS], ["board", board]];
await Promise.all(parts.map(([name, run]) => run().catch(err => failures.push(`[${name}] stopped: ${String(err.message || err).split("\n").slice(0, 3).join(" ")}`))));
await browser.close();
server.close();
if (failures.length){ console.error("Smoke test FAILED:\n- " + failures.join("\n- ")); process.exit(1); }
console.log(`Smoke test passed: ${SIZES.length} app sizes and the board${takeShots ? "; screenshots in shots/" : ""}.`);
