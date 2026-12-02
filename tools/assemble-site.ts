// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Stage 6 of the site build (DESIGN.md section 13.9.6): a plain copy, with no
// checks of its own, after esbuild has written site/js/ (stage 5). Every copied
// file is byte for byte its source: nothing is edited, combined, or minified.
//
//   site/index.html, site/css/   copied from the repository
//   site/manifest.webmanifest,   the manifest and the app's icons, for installing
//   site/app-icon/               on the home screen (DESIGN.md section 3.1)
//   site/licenses/<package>.txt  the license of each library packed into the app,
//                                which its license requires us to publish with it
//   site/version.json            the app's version, from package.json
//
// Run with: node tools/assemble-site.ts   (part of npm run build)

import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const SITE = "site";

/** The app's own files, copied as they are. */
const APP_FILES = ["index.html", "css", "manifest.webmanifest", "app-icon"];

/** Each library packed into the app, and the file in its npm package that holds its license (NOTICES.md). */
const LICENSES: Record<string, string> = { leaflet: "LICENSE" };

// The script's work starts here: node runs the file from the top, and everything above only defines.
mkdirSync(join(SITE, "licenses"), { recursive: true });
for (const file of APP_FILES) {
  cpSync(file, join(SITE, file), { recursive: true });
}

for (const [pkg, file] of Object.entries(LICENSES)) {
  cpSync(join("node_modules", pkg, file), join(SITE, "licenses", `${pkg}.txt`));
  console.log(`${pkg}'s license → site/licenses/${pkg}.txt`);
}

// The app's version (DESIGN.md section 11.3), for Settings and the update check.
const data: unknown = JSON.parse(readFileSync("package.json", "utf8"));
if (typeof data !== "object" || data === null) {
  throw new Error("package.json is not a JSON object: stage 4 should have stopped");
}
const version: unknown = Reflect.get(data, "version");
if (typeof version !== "string") {
  throw new Error('package.json has no "version": stage 4 should have stopped');
}
writeFileSync(join(SITE, "version.json"), JSON.stringify({ version }) + "\n");
console.log(`app version ${version} → site/version.json`);
console.log("site/ is assembled");
