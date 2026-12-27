// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Stage 7 of the site build (docs/CI.md section 3.7): checks the finished site/
// like an installed package: every file its own files refer to must be in it.
// It starts at index.html and follows the references written in each file it
// reaches, so it grows with the app and needs no list of files:
//
//   HTML         <script src>, <link href>, <img src>, <source src>
//   JavaScript   import … from "./…", import "./…", import("./…"), and the source map
//   CSS          url(…) and @import, and the source map
//   Manifest     the icons it lists (manifest.webmanifest, read as JSON)
//
// Addresses on other websites (https:, data:, …) and in-page anchors (#…) are left
// out. Addresses the code builds while running cannot be seen here; the phone
// tests catch those (docs/CI.md section 4.1). Exits with 1 if a file is missing.
// The files of site/icons/, which the app names only while it runs, are read too.
// Every SVG it reaches must hold none of the known ways to run code (ACTIVE_SVG): an SVG
// opened by itself runs them, outside the page's security policy (section 14.3). It is a
// filter, not a full reader: the real protection is publishing only named files, drawn
// for Trip Map or from a trusted source (section 14.1).
//
// Run with: node tools/check-references.ts   (part of npm run build)

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, extname, join, normalize, relative, sep } from "node:path";

/** The folder the build wrote, relative to the repository's root, where npm runs every command. */
const SITE = "site";

/** A folder whose files the app names only while it runs (src/pins.ts), so no reference reaches them. */
const RUN_TIME_FOLDER = "icons";

/** The page the phone opens first: every chain of references starts here. */
const START = "index.html";

/** For each kind of file, the patterns whose first group is a referenced address. */
const PATTERNS: Record<string, RegExp[]> = {
  ".html": [/<(?:script|link|img|source)\b[^>]*?\s(?:src|href)\s*=\s*["']([^"']+)["']/gi],
  // Static imports only at the start of a statement (a line, or after ";" in minified code),
  // so an example of an import inside a comment is not taken for a real one.
  ".js": [
    /(?:^|;)\s*(?:import|export)\b[^"'`;]*?\bfrom\s*["'](\.{1,2}\/[^"']+)["']/gm,
    /(?:^|;)\s*import\s*["'](\.{1,2}\/[^"']+)["']/gm,
    /\bimport\(\s*["'](\.{1,2}\/[^"']+)["']\s*\)/g,
    /^\/\/# sourceMappingURL=(\S+)\s*$/gm,
  ],
  ".css": [/url\(\s*["']?([^"')]+?)["']?\s*\)/g, /@import\s+["']([^"']+)["']/g, /\/\*# sourceMappingURL=(\S+) \*\//g],
};

/**
 * Finds the known ways an SVG runs code: <script> and <foreignObject> (HTML inside), also with a prefix
 * (<svg:script>); an on…= event handler; javascript:, also with spaces or tabs between its letters, which
 * browsers drop; and any &#… character code, which could spell any of these. Our drawings need none of them.
 */
const ACTIVE_SVG =
  /<(?:[\w-]+:)?(?:script|foreignObject)\b|\s(?:[\w-]+:)?on[a-z]+\s*=|j\s*a\s*v\s*a\s*s\s*c\s*r\s*i\s*p\s*t\s*:|&#/i;

/** Why an SVG must hold none of them (DESIGN.md section 14.3): the page's security policy does not cover it. */
const SVG_RISK = "an SVG opened by itself, outside the page, would run it";

/**
 * Whether an address points outside our site, so there is no file in site/ to check.
 *   - In our site: a file in site/, named relative to the file that refers to it
 *     ("js/main.js", "./images/x.png"). These are checked.
 *   - Outside: a file on another website ("https://…", "//host/…"), data written inside
 *     the address itself ("data:…"), or no file at all: a place in the page ("#top"),
 *     an action ("mailto:…", "tel:…"). These are left out.
 * Receives the address as written. Returns true if the check leaves it out.
 */
function isOutside(address: string): boolean {
  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(address); // https:…, data:…, mailto:…
  const isOtherWebsite = address.startsWith("//"); // //cdn.example.com/a.js
  const isAnchorInPage = address.startsWith("#"); // #top
  return hasScheme || isOtherWebsite || isAnchorInPage;
}

/**
 * A manifest's text, read as a JSON object.
 * Receives the text and the file's name, for the error message. Stops with a clear error if it is not a JSON object.
 */
function parsed(manifestText: string, fileName: string): object {
  let data: unknown;
  try {
    data = JSON.parse(manifestText);
  } catch (error) {
    throw new Error(`${fileName} is not valid JSON: ${String(error)}`);
  }
  // prettier-ignore
  if ((typeof data !== "object") || (data === null) || Array.isArray(data)) {
    throw new Error(`${fileName} must hold a JSON object`);
  }
  return data;
}

/**
 * The icon addresses a manifest lists, as written ("app-icon/icon-192.png"). A manifest is JSON,
 * so its icons are read as data, not found by a pattern in its text.
 * Receives the manifest's text and its name, for the error messages. Returns the addresses;
 * stops with a clear error if the text is not a JSON object, or its icon list is not well formed.
 */
function iconAddresses(manifestText: string, fileName: string): string[] {
  const icons: unknown = Reflect.get(parsed(manifestText, fileName), "icons");
  if (icons === undefined) return []; // a manifest may have no icons
  if (!Array.isArray(icons)) throw new Error(`${fileName}: "icons" must be a list`);

  const addresses: string[] = [];
  for (const icon of icons) {
    // prettier-ignore
    if ((typeof icon !== "object") || (icon === null)) throw new Error(`${fileName}: every icon must be an object`);
    const src: unknown = Reflect.get(icon, "src");
    // prettier-ignore
    if ((typeof src !== "string") || (src === "")) throw new Error(`${fileName}: every icon needs a "src" text`);
    addresses.push(src);
  }
  return addresses;
}

/**
 * The addresses one file of the site refers to.
 * Receives the file's path inside site/, such as "js/main.js". Returns the addresses as written in it.
 */
function referencesIn(file: string): string[] {
  const text = readFileSync(join(SITE, file), "utf8");
  // prettier-ignore
  if ((extname(file) === ".svg") && ACTIVE_SVG.test(text)) {
    throw new Error(`site/${file} holds a script, an event handler, embedded HTML, or a &# code: ${SVG_RISK}`);
  }
  if (extname(file) === ".webmanifest") return iconAddresses(text, `site/${file}`);

  const patterns = PATTERNS[extname(file)] ?? [];

  const addresses: string[] = [];
  for (const pattern of patterns) {
    // A pattern can match many times in one file; match[1] is the part in round brackets.
    for (const match of text.matchAll(pattern)) {
      addresses.push(match[1] ?? "");
    }
  }
  return addresses;
}

/**
 * Turns an address written in a file into a path inside site/, or explains why it cannot be one.
 * Receives the referring file and the address. Returns the path (with "/"), or an error text.
 */
function resolveAddress(from: string, address: string): { path: string } | { error: string } {
  // "images/x.png?v=2#top" → "images/x.png": what follows ? or # does not name a file.
  const withoutQuery = address.split(/[?#]/)[0] ?? "";
  // "my%20map.png" → "my map.png": the name the file has on disk.
  let fileName: string;
  try {
    fileName = decodeURIComponent(withoutQuery);
  } catch {
    // "a%E0%A4%A.png" has a broken %-code: name the file and the address, not a stack trace.
    return { error: `${from} refers to ${address}, whose %-codes are broken` };
  }

  // "/js/main.js" would point at the root of github.io, not at the app's own folder.
  if (fileName.startsWith("/")) {
    return { error: `${from} refers to ${address}: an address from the root breaks on GitHub Pages` };
  }

  // An address is relative to the folder of the file that holds it:
  // "images/x.png" written in "js/main.css" → "js/images/x.png".
  const fullPath = normalize(join(SITE, dirname(from), fileName));
  const pathInSite = relative(SITE, fullPath);

  // "../../secret.txt" climbs out of site/: the phone could never get it.
  if (pathInSite.startsWith("..")) {
    return { error: `${from} refers to ${address}, which is outside site/` };
  }

  // Windows writes "js\images\x.png"; always use "/", so each file has one name.
  return { path: pathInSite.split(sep).join("/") };
}

/**
 * Follows every reference from index.html, file by file, and each new file's own references in turn.
 * Follows only file names written as they are (PATTERNS):
 *   - HTML: files the page loads: <script src>, <link href> (styles, icons), <img src>, <source src>.
 *   - JavaScript: imports: import … from "./…", export … from "./…", import "./…", import("./…"),
 *     and the source map (//# sourceMappingURL=…).
 *   - CSS: url(…) (images, fonts), @import, and the source map.
 *   - The manifest (manifest.webmanifest): the icons it lists.
 * Does not follow files the code opens while running (fetch("…"), a service worker, a Worker),
 * names built in variables, or links to other pages (<a href>); the phone tests catch those.
 * Receives nothing. Returns the files reached and the problems found.
 */
function followReferences(): { reached: Set<string>; problems: string[] } {
  const reached = new Set<string>([START]); // every file seen so far, so none is read twice
  const queue = [START]; // the files still to read; a new file joins at the end
  const problems: string[] = [];

  let file = queue.shift();
  while (file !== undefined) {
    for (const address of referencesIn(file)) {
      // prettier-ignore
      if ((address === "") || isOutside(address)) continue; // not a file in site/

      const resolved = resolveAddress(file, address);
      if ("error" in resolved) {
        problems.push(resolved.error);
        continue;
      }
      if (!existsSync(join(SITE, resolved.path))) {
        problems.push(`${file} refers to ${address}, which is not in site/`);
        continue;
      }
      if (!reached.has(resolved.path)) {
        reached.add(resolved.path);
        queue.push(resolved.path); // its own references are read in a later round
      }
    }
    file = queue.shift();
  }
  return { reached, problems };
}

// The script's work starts here: node runs the file from the top, and everything above only defines.
if (!existsSync(join(SITE, START))) {
  throw new Error(`site/${START} is missing: stage 6 did not run`);
}

const { reached, problems } = followReferences();

// The icons are named by the app while it runs, so no reference reaches them: each is read here,
// so an SVG among them that could run code stops the build too
const runTimeFiles = existsSync(join(SITE, RUN_TIME_FOLDER)) ? readdirSync(join(SITE, RUN_TIME_FOLDER)) : [];
for (const name of runTimeFiles) {
  referencesIn(`${RUN_TIME_FOLDER}/${name}`);
}
for (const problem of problems) {
  console.error(problem);
}
console.log(`Followed the references of ${reached.size} file(s) from ${START}: ${problems.length} missing.`);

if (problems.length > 0) {
  process.exit(1); // stops npm run build
}
