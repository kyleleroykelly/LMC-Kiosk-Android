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

async function open(opts, inApp, position = GEO){
  const ctx = await browser.newContext({...opts, deviceScaleFactor: 1, ...(position ? {geolocation: position, permissions: ["geolocation"]} : {})});
  if (!position) await ctx.addInitScript(() => {
    // Simulate a user who denies permission. No route should assume a campus.
    navigator.geolocation.watchPosition = (_ok, fail) => { setTimeout(() => fail({code:1}), 0); return 1; };
    navigator.geolocation.clearWatch = () => {};
  });
  // Live data would come from the internet; the test uses the copies in www/.
  await ctx.route(/github\.io\//, r => r.abort());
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
  check(await page.locator("#v-home .quick button").count() === 1 && (await page.locator("#v-home .quick").textContent()).includes("Campus & building maps"), tag("Todd Center shortcuts still showing"));
  check(await page.evaluate(() => score({name:"Test Name", bkey:"todd", campus:BH}, "name") === score({name:"Test Name", bkey:"southhaven", campus:"South Haven Campus"}, "name")), tag("Todd Center search preference persists"));
  await shot(page, size.name + "-1-home");
  check(requested.some(p => p.endsWith("/events-all.json")), tag("didn't read the all-campus events (events-all.json)"));

  await page.click('[data-go="people"]');
  await page.waitForSelector("#list .row");
  check(!(await page.isVisible("#scope")), tag("Todd Center / All of LMC switch showing"));
  check(await page.$eval("#list", l => !!l.querySelector(".grouphead")), tag("people list isn't all of LMC"));
  await shot(page, size.name + "-2-people");
  await page.click("#list .row");
  await page.waitForSelector("#detail .appdir");
  await page.waitForFunction(() => /away|You're near/.test(document.querySelector(".appdir-dist")?.textContent || ""), null, {timeout: 10000})
    .catch(() => failures.push(tag("no distance on the Getting there card")));
  const href = await page.getAttribute(".appdir-go", "href");
  check(/google\.com\/maps\/dir\/\?api=1&destination=[\d.-]+,[\d.-]+&travelmode=walking/.test(href || ""), tag("bad directions link " + href));
  await shot(page, size.name + "-3-person");

  await page.click("#home");
  await page.click('[data-go="offices"]');
  await page.waitForSelector("#list .row");
  check(await page.locator("#list").textContent().then(s => /Todd Center/.test(s) && /Main Bldg|Hanson Tech/.test(s)), tag("offices not across LMC"));
  await shot(page, size.name + "-4-offices");

  await page.click("#home");
  await page.click('[data-go="campus"]');
  await page.waitForSelector('[data-choice="niles"]');
  check(await page.locator('[data-choice="southhaven"]').count() === 1, tag("campus directory missing South Haven"));
  await shot(page, size.name + "-4-buildings");
  await page.click('[data-choice="niles"]');
  await page.waitForSelector("#detail .appdir");
  check((await page.locator("#detail .plate").textContent()).includes("Bertrand Innovation Center"), tag("wrong building destination"));
  check(/travelmode=driving/.test(await page.getAttribute(".appdir-go","href") || ""), tag("far-away directions should drive"));

  await page.click("#home");
  await page.click('[data-go="map"]');
  await page.waitForSelector('[data-choice="campus"]');
  check(await page.locator('[data-choice="main"]').count() === 1 && await page.locator('[data-choice="southhaven"]').count() === 1, tag("building map selection missing"));
  await shot(page, size.name + "-5-map-picker");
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

  await page.click("#home");
  await page.click('[data-go="calendar"]');
  await page.waitForSelector(".calgrid");
  await shot(page, size.name + "-7-calendar");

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

  for (const e of errors) failures.push(tag("page error: " + e));
  await ctx.close();
}

// No GPS permission: keep the map chooser and destination link usable and
// don't select a building, a current-position pin or a mode of travel.
{
  const {ctx, page, errors} = await open(SIZES[0], true, null);
  await page.click('[data-go="map"]');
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

await browser.close();
server.close();
if (failures.length){ console.error("Smoke test FAILED:\n- " + failures.join("\n- ")); process.exit(1); }
console.log(`Smoke test passed: ${SIZES.length} app sizes and the board${takeShots ? "; screenshots in shots/" : ""}.`);
