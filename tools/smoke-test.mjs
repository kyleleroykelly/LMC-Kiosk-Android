// Opens the built app (www/) in Chromium at phone and tablet sizes, pretending to be inside
// the Android app, and walks through the main screens. Also opens it as the kiosk board
// (not in the app) to make sure the board looks and behaves as before.
// Fails on any page error or missing piece. Screenshots go to shots/ (set SHOTS=0 to skip).
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {chromium} from "playwright";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const www = path.join(root, "www"), shots = path.join(root, "shots");
const takeShots = process.env.SHOTS !== "0";
if (!fs.existsSync(path.join(www, "index.html"))) { console.error("Run npm run assemble first."); process.exit(1); }
if (takeShots) fs.mkdirSync(shots, {recursive: true});

const TYPES = {".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".jpg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json"};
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

async function open(opts, inApp){
  const ctx = await browser.newContext({...opts, deviceScaleFactor: 1, geolocation: GEO, permissions: ["geolocation"]});
  // Live data would come from the internet; the test uses the copies in www/.
  await ctx.route(/github\.io\//, r => r.abort());
  if (inApp) await ctx.addInitScript(() => { window.Capacitor = {isNativePlatform: () => true, getPlatform: () => "android"}; });
  const page = await ctx.newPage();
  const errors = [], requested = [];
  page.on("request", r => requested.push(new URL(r.url()).pathname));
  page.on("pageerror", e => errors.push(String(e)));
  page.on("console", m => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.goto(url);
  return {ctx, page, errors, requested};
}
const shot = async (page, name) => { if (takeShots) await page.screenshot({path: path.join(shots, name + ".png")}); };

for (const size of SIZES){
  const {ctx, page, errors, requested} = await open(size, true);
  const tag = s => `[${size.name}] ${s}`;
  await page.waitForSelector(".tile");
  check(await page.$eval("html", h => h.classList.contains("in-app")), tag("not in app mode"));
  check(!(await page.isVisible("#attract")), tag("start screen showing"));
  check(!(await page.isVisible("#welcome")), tag("Welcome screen button showing"));
  await shot(page, size.name + "-1-home");
  check(requested.some(p => p.endsWith("/events-all.json")), tag("didn't read the all-campus events (events-all.json)"));

  await page.click('[data-go="people"]');
  await page.waitForSelector("#list .row");
  check(!(await page.isVisible("#scope")), tag("Todd Center / All of LMC switch showing"));
  check(await page.$eval("#list", l => !!l.querySelector(".grouphead")), tag("people list isn't all of LMC"));
  await shot(page, size.name + "-2-people");
  await page.click("#list .row");
  await page.waitForSelector("#detail .appdir");
  await page.waitForFunction(() => /away|You're at/.test(document.querySelector(".appdir-dist")?.textContent || ""), null, {timeout: 10000})
    .catch(() => failures.push(tag("no distance on the Getting there card")));
  const href = await page.getAttribute(".appdir-go", "href");
  check(/google\.com\/maps\/dir\/\?api=1&destination=[\d.-]+,[\d.-]+&travelmode=walking/.test(href || ""), tag("bad directions link " + href));
  await shot(page, size.name + "-3-person");

  await page.click("#home");
  await page.click('[data-go="campus"]');
  await page.waitForSelector("#list .row");
  await page.click("#list .row.away");
  await page.waitForSelector("#detail .appdir");
  await page.waitForTimeout(300);
  await shot(page, size.name + "-4-elsewhere");

  await page.click("#home");
  await page.click('[data-go="map"]');
  await page.waitForSelector('[data-bk="campus"]');
  await page.click('[data-bk="campus"]');
  await page.waitForSelector(".pin.me", {timeout: 10000}).catch(() => failures.push(tag("no location dot on the campus map")));
  check(!(await page.$(".mapcard .pin.yah")), tag("kiosk star still on the campus map"));
  await shot(page, size.name + "-5-campus-map");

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

  await page.click("#home");
  await page.click('[data-go="calendar"]');
  await page.waitForSelector(".calgrid");
  await shot(page, size.name + "-7-calendar");

  for (const e of errors) failures.push(tag("page error: " + e));
  await ctx.close();
}

// The board: no app mode, start screen showing, nothing from app/ loaded.
{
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
  await page.click('[data-go="people"]');
  await page.waitForSelector("#list .row");
  await page.click("#list .row");
  await page.waitForSelector("#detail .plate");
  check(!(await page.$(".appdir")), "[board] app card on the board");
  await shot(page, "board-2-person");
  for (const e of errors) failures.push("[board] page error: " + e);
  await ctx.close();
}

await browser.close();
server.close();
if (failures.length){ console.error("Smoke test FAILED:\n- " + failures.join("\n- ")); process.exit(1); }
console.log(`Smoke test passed: ${SIZES.length} app sizes and the board${takeShots ? "; screenshots in shots/" : ""}.`);
