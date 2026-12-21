// Builds the app's web content in www/ from a checkout of the kiosk repository.
//   KIOSK_DIR   where the kiosk is checked out (default: ../todd-center-kiosk)
//   APP_VERSION shown in the kiosk footer as "app <version>" (default: local)
// Copy the common kiosk pages and data, then install this repository's app-only layer.
// That layer switches itself on inside the app. Board videos are left out.
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const kiosk = path.resolve(root, process.env.KIOSK_DIR || "../todd-center-kiosk");
const www = path.join(root, "www");
const fail = msg => { console.error("assemble: " + msg); process.exit(1); };

if (!fs.existsSync(path.join(kiosk, "index.html"))) fail(`no kiosk found at ${kiosk} (set KIOSK_DIR)`);
const index = fs.readFileSync(path.join(kiosk, "index.html"), "utf8");
if (!index.includes("window.IN_APP") || !index.includes('app/app.js') || !index.includes('app/app-early.js'))
  fail("this kiosk version has no app-loading hooks. Build from an app-compatible kiosk revision.");

// Not needed in the app: repository files, source material, and the start screen videos.
const SKIP = new Set([".git", ".github", "docs", "video", "scripts", "README.md", "CHANGELOG.md", ".gitignore", ".gitattributes", "app"]);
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

// All app behavior is owned here, not in the kiosk checkout. Keep the original
// conditional loading paths in index.html; the board never requests these files.
const app = path.join(www, "app");
fs.mkdirSync(app, {recursive: true});
for (const name of ["app.css", "app.js", "app-data.js", "app-early.js", "one-lmc-emblem.webp"]){
  fs.copyFileSync(path.join(root, "app-web", name), path.join(app, name));
}

// Capacitor's page-side library, so app/app.js can reach the Back button and system bars.
fs.copyFileSync(path.join(root, "node_modules/@capacitor/core/dist/capacitor.js"), path.join(www, "app/capacitor.js"));
const build = {version: process.env.APP_VERSION || "local", kioskRef: process.env.KIOSK_REF || "", kioskSha: process.env.KIOSK_SHA || ""};
fs.writeFileSync(path.join(www, "app/build-info.js"), "window.APP_BUILD = " + JSON.stringify(build) + ";\n");
console.log(`assemble: ${files} kiosk files (${(bytes / 1048576).toFixed(1)} MB) from ${kiosk} into www/, app ${build.version}`);
