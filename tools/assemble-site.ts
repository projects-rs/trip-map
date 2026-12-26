// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Stage 6 of the site build (DESIGN.md section 13.9.6): a plain copy, with no
// checks of its own, after esbuild has written site/js/ (stage 5). Every copied
// file is byte for byte its source: nothing is edited, combined, or minified.
//
//   site/index.html,             the page and its style, copied from the repository
//   site/css/app.css
//   site/manifest.webmanifest,   the manifest and the app's five icon files, for installing
//   site/app-icon/               on the home screen (section 3.1)
// Every file is named one by one, never as its folder.
//   site/licenses/<package>.txt  the license of each library packed into the app,
//                                which its license requires us to publish with it
//   site/version.json            the app's version, from package.json
//
// Run with: node tools/assemble-site.ts   (part of npm run build)

import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import iconSet from "../icons/icons.json" with { type: "json" };

const SITE = "site";

/**
 * The app's own files, copied as they are. Each is named one by one, never as its folder, so nothing
 * put in css/ or app-icon/ by mistake is published (DESIGN.md sections 3.1 and 14.3).
 */
const APP_FILES = [
  "index.html",
  "css/app.css",
  "manifest.webmanifest",
  "app-icon/icon.svg",
  "app-icon/icon-192.png",
  "app-icon/icon-512.png",
  "app-icon/icon-maskable-512.png",
  "app-icon/apple-touch-icon.png",
  "app-icon/start-screen.svg",
];

/**
 * The dark circle behind each icon's white symbol in icons/: the published icons leave it out, so
 * the pin's group colors show behind the symbol instead (DESIGN.md sections 5.1 and 5.4).
 */
const ICON_CIRCLE = '<circle cx="22" cy="22" r="22" fill="#444441"/>';

/** Put where the circle was: the icons' license (Apache-2.0, section 4b) asks a changed file to say so. */
const ICON_CHANGED = "<!-- Changed by Trip Map: the dark background circle removed -->";

/** The form of an icon's id, so it can only name a file in icons/: lowercase letters and digits joined by "-". */
const ICON_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Each library packed into the app, and the file in its npm package that holds its license (NOTICES.md). */
const LICENSES: Record<string, string> = { leaflet: "LICENSE", ajv: "LICENSE", "fast-deep-equal": "LICENSE" };

// The script's work starts here: node runs the file from the top, and everything above only defines.
mkdirSync(join(SITE, "licenses"), { recursive: true });
for (const file of APP_FILES) {
  const target = join(SITE, file);
  mkdirSync(dirname(target), { recursive: true }); // site/app-icon/ for the first icon
  cpSync(file, target, { recursive: true });
}

for (const [pkg, file] of Object.entries(LICENSES)) {
  cpSync(join("node_modules", pkg, file), join(SITE, "licenses", `${pkg}.txt`));
  console.log(`${pkg}'s license → site/licenses/${pkg}.txt`);
}

// The icons, each named by icons.json and never the whole folder, published without their circle;
// their license goes with them (NOTICES.md)
mkdirSync(join(SITE, "icons"), { recursive: true });
for (const icon of iconSet.icons) {
  if (!ICON_ID.test(icon.id)) throw new Error(`icons/icons.json: "${icon.id}" is not an icon id`);
  const picture = readFileSync(join("icons", `${icon.id}.svg`), "utf8");
  if (!picture.includes(ICON_CIRCLE)) {
    throw new Error(`icons/${icon.id}.svg has no dark circle to leave out: was it drawn another way?`);
  }
  writeFileSync(join(SITE, "icons", `${icon.id}.svg`), picture.replace(ICON_CIRCLE, ICON_CHANGED));
}
// The icons' license: the Pictogrammers note, and the full Apache-2.0 text it refers to (section 4a)
cpSync(join("icons", "LICENSE"), join(SITE, "licenses", "icons.txt"));
cpSync(join("icons", "LICENSE-Apache-2.0.txt"), join(SITE, "licenses", "icons-apache-2.0.txt"));
console.log(
  `${iconSet.icons.length} icons → site/icons/, their license → site/licenses/icons.txt and icons-apache-2.0.txt`,
);

// The app's version (DESIGN.md section 11.3), for Settings and the update check.
const data: unknown = JSON.parse(readFileSync("package.json", "utf8"));
// prettier-ignore
if ((typeof data !== "object") || (data === null)) {
  throw new Error("package.json is not a JSON object: stage 4 should have stopped");
}
const version: unknown = Reflect.get(data, "version");
if (typeof version !== "string") {
  throw new Error('package.json has no "version": stage 4 should have stopped');
}
writeFileSync(join(SITE, "version.json"), JSON.stringify({ version }) + "\n");
console.log(`app version ${version} → site/version.json`);
console.log("site/ is assembled");
