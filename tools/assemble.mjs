// Builds the app's web content in www/ from a checkout of the kiosk repository.
//   KIOSK_DIR   where the kiosk is checked out (default: ../todd-center-kiosk)
//   APP_VERSION shown in the kiosk footer as "app <version>" (default: local)
// The kiosk's own files are copied as they are. The app layer (the kiosk's app/ folder)
// switches itself on inside the app. Large videos for the board's start screen are left out.
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const kiosk = path.resolve(root, process.env.KIOSK_DIR || "../todd-center-kiosk");
const www = path.join(root, "www");
const fail = msg => { console.error("assemble: " + msg); process.exit(1); };

if (!fs.existsSync(path.join(kiosk, "index.html"))) fail(`no kiosk found at ${kiosk} (set KIOSK_DIR)`);
const index = fs.readFileSync(path.join(kiosk, "index.html"), "utf8");
if (!index.includes("window.IN_APP") || !fs.existsSync(path.join(kiosk, "app", "app.js")))
  fail("this kiosk version has no app support (window.IN_APP and app/app.js). Build from a kiosk branch that has it.");

// Not needed in the app: repository files, source material, and the start screen videos.
const SKIP = new Set([".git", ".github", "docs", "video", "scripts", "README.md", "CHANGELOG.md", ".gitignore", ".gitattributes"]);
const skipFile = rel => /^media\/.*\.(mp4|webm|mov)$/i.test(rel) || /\.slides\.txt$/.test(rel);

fs.rmSync(www, {recursive: true, force: true});
let files = 0, bytes = 0;
function copy(dir, rel = ""){
  for (const e of fs.readdirSync(dir, {withFileTypes: true})){
    const r = rel ? rel + "/" + e.name : e.name;
    if (!rel && SKIP.has(e.name)) continue;
    if (e.isDirectory()){ copy(path.join(dir, e.name), r); continue; }
    if (skipFile(r)) continue;
    fs.mkdirSync(path.join(www, rel), {recursive: true});
    fs.copyFileSync(path.join(dir, e.name), path.join(www, r));
    files++; bytes += fs.statSync(path.join(dir, e.name)).size;
  }
}
copy(kiosk);

// Capacitor's page-side library, so app/app.js can reach the Back button and system bars.
fs.copyFileSync(path.join(root, "node_modules/@capacitor/core/dist/capacitor.js"), path.join(www, "app/capacitor.js"));
const build = {version: process.env.APP_VERSION || "local", kioskRef: process.env.KIOSK_REF || "", kioskSha: process.env.KIOSK_SHA || ""};
fs.writeFileSync(path.join(www, "app/build-info.js"), "window.APP_BUILD = " + JSON.stringify(build) + ";\n");
console.log(`assemble: ${files} kiosk files (${(bytes / 1048576).toFixed(1)} MB) from ${kiosk} into www/, app ${build.version}`);
