// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Tests of stage 7 of the build, tools/check-references.ts (DESIGN.md section 13.4,
// docs/CI.md section 3.7): the references it follows in HTML, JavaScript, CSS, and the manifest,
// and its bad inputs. The script runs from the top when loaded, so each test writes a
// small fake site/ in a new temporary folder, runs the script there as the build does,
// and deletes the folder. Fake data only; the real site/ is never touched.
// In Node, with no page: run once, not once per phone.
import { test, expect } from "playwright/test";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

/** The script under test, found from the repository's root, where npm runs the tests. */
const SCRIPT = resolve("tools/check-references.ts");

/** The manifest's name, as the script's messages give it. */
const MANIFEST = "site/manifest.webmanifest";

/** The files of a fake site: each path inside site/, and its text. */
type SiteFiles = Record<string, string>;

/**
 * A small site whose every reference is in place, one of each kind stage 7 follows:
 * the page's manifest, style, and script; an import in the script; an image the style uses;
 * and the manifest's icon. 7 files in all.
 */
const GOOD_SITE: SiteFiles = {
  "index.html": [
    '<link rel="manifest" href="manifest.webmanifest" />',
    '<link rel="stylesheet" href="css/app.css" />',
    '<script type="module" src="js/main.js"></script>',
  ].join("\n"),
  "js/main.js": 'import "./part.js";\n',
  "js/part.js": "export const part = 1;\n",
  "css/app.css": ".dot { background: url(images/dot.png); }\n",
  "css/images/dot.png": "",
  "manifest.webmanifest": JSON.stringify({ icons: [{ src: "app-icon/icon.png" }] }),
  "app-icon/icon.png": "",
};

/**
 * Runs stage 7 on a fake site, as `npm run build` does in the repository.
 * Writes the files under site/ in a new temporary folder, runs the script there, and deletes the folder.
 * Returns the exit code (0 when every reference is in place) and everything the script printed.
 */
function checkSite(files: SiteFiles): { code: number | null; output: string } {
  const folder = mkdtempSync(join(tmpdir(), "trip-map-references-"));
  try {
    for (const [name, text] of Object.entries(files)) {
      const path = join(folder, "site", name);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, text);
    }
    const result = spawnSync(process.execPath, [SCRIPT], { cwd: folder, encoding: "utf8" });
    return { code: result.status, output: result.stdout + result.stderr };
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

/** The good site with one file left out. */
function withoutFile(name: string): SiteFiles {
  const files = { ...GOOD_SITE };
  delete files[name];
  return files;
}

/** The good site with another manifest text. */
function withManifest(manifestText: string): SiteFiles {
  return { ...GOOD_SITE, "manifest.webmanifest": manifestText };
}

/**
 * What: A site whose every reference is in place passes, and every kind of reference is followed.
 * How: Run stage 7 on GOOD_SITE; expect exit code 0 and all 7 files reached.
 * Interface: npm run build → tools/check-references.ts (HTML, JavaScript, CSS, manifest)
 */
test("a site whose every reference is in place passes", () => {
  const run = checkSite(GOOD_SITE);
  expect(run.output).toContain("Followed the references of 7 file(s) from index.html: 0 missing.");
  expect(run.code).toBe(0);
});

/**
 * What: A missing file anywhere in the chain stops the build, naming the file that refers to it.
 * How: Leave out, in turn, the imported script, the style's image, and the manifest's icon;
 *      expect exit code 1 and a message naming the referring file and the address.
 * Interface: npm run build → tools/check-references.ts
 */
test("a missing file anywhere in the chain stops the build", () => {
  const cases = [
    { missing: "js/part.js", message: "js/main.js refers to ./part.js, which is not in site/" },
    { missing: "css/images/dot.png", message: "css/app.css refers to images/dot.png, which is not in site/" },
    {
      missing: "app-icon/icon.png",
      message: "manifest.webmanifest refers to app-icon/icon.png, which is not in site/",
    },
  ];
  for (const { missing, message } of cases) {
    const run = checkSite(withoutFile(missing));
    expect(run.output).toContain(message);
    expect(run.code).toBe(1);
  }
});

/**
 * What: A manifest that is not a JSON object stops the build with a clear error naming it.
 * How: Give the manifest as broken JSON, an empty text, a list, a number, and null;
 *      expect a failed run and the error each time.
 * Interface: tools/check-references.ts → iconAddresses → parsed
 */
test("a manifest that is not a JSON object is refused with a clear error", () => {
  const cases = [
    { text: "{ broken", message: `${MANIFEST} is not valid JSON` },
    { text: "", message: `${MANIFEST} is not valid JSON` },
    { text: "[]", message: `${MANIFEST} must hold a JSON object` },
    { text: "42", message: `${MANIFEST} must hold a JSON object` },
    { text: "null", message: `${MANIFEST} must hold a JSON object` },
  ];
  for (const { text, message } of cases) {
    const run = checkSite(withManifest(text));
    expect(run.output).toContain(message);
    expect(run.code).not.toBe(0);
  }
});

/**
 * What: A manifest's icon list of the wrong shape is refused, never half read; no "icons" at all is allowed.
 * How: Give "icons" as text, as an object, with an icon that is a number or null, and with a "src"
 *      that is missing, empty, a number, or a list; expect a failed run with the error each time.
 *      Then give a manifest with no "icons"; expect it to pass.
 * Interface: tools/check-references.ts → iconAddresses
 */
test("a manifest's icon list of the wrong shape is refused", () => {
  const cases = [
    { icons: "app-icon/icon.png", message: '"icons" must be a list' },
    { icons: { src: "app-icon/icon.png" }, message: '"icons" must be a list' },
    { icons: [42], message: "every icon must be an object" },
    { icons: [null], message: "every icon must be an object" },
    { icons: [{ sizes: "512x512" }], message: 'every icon needs a "src" text' },
    { icons: [{ src: "" }], message: 'every icon needs a "src" text' },
    { icons: [{ src: 7 }], message: 'every icon needs a "src" text' },
    { icons: [{ src: ["app-icon/icon.png"] }], message: 'every icon needs a "src" text' },
  ];
  for (const { icons, message } of cases) {
    const run = checkSite(withManifest(JSON.stringify({ icons })));
    expect(run.output).toContain(`${MANIFEST}: ${message}`);
    expect(run.code).not.toBe(0);
  }

  const noIcons = checkSite(withManifest(JSON.stringify({ name: "Trip Map" })));
  expect(noIcons.code).toBe(0);
});

/**
 * What: An address that leaves site/ or starts at the root is refused; one on another website,
 *       inside the address itself, or in the page is left out, since site/ holds no file for it.
 * How: Give the manifest an icon "../../secret.png", then "/app-icon/icon.png"; expect a refusal each.
 *      Add to the page a script on another website, a data: image, and an anchor; expect a pass.
 * Interface: tools/check-references.ts → isOutside, resolveAddress
 * Threat: A file that names something outside the published site, or a path that breaks on GitHub Pages.
 * Hazard: The build would accept an install icon or a file the phone can never load.
 */
test("unusual addresses are refused or left out", () => {
  const outside = checkSite(withManifest(JSON.stringify({ icons: [{ src: "../../secret.png" }] })));
  expect(outside.output).toContain("refers to ../../secret.png, which is outside site/");
  expect(outside.code).toBe(1);

  const fromRoot = checkSite(withManifest(JSON.stringify({ icons: [{ src: "/app-icon/icon.png" }] })));
  expect(fromRoot.output).toContain("an address from the root breaks on GitHub Pages");
  expect(fromRoot.code).toBe(1);

  const page = [
    GOOD_SITE["index.html"],
    '<script src="https://example.com/a.js"></script>',
    '<img src="data:image/png;base64,AAAA" />',
    '<link href="#top" />',
  ].join("\n");
  const leftOut = checkSite({ ...GOOD_SITE, "index.html": page });
  expect(leftOut.code).toBe(0);
});

/**
 * What: A site without its start page stops at once, saying the step before did not run.
 * How: Leave out index.html; expect a failed run naming it.
 * Interface: npm run build → tools/check-references.ts
 */
test("a site without index.html is refused", () => {
  const run = checkSite(withoutFile("index.html"));
  expect(run.output).toContain("site/index.html is missing");
  expect(run.code).not.toBe(0);
});

/**
 * What: An address with a broken %-code is refused with a clear message, not a crash with a stack trace.
 * How: Give the manifest an icon "app-icon/a%E0%A4%A.png"; expect a failed run naming the address.
 * Interface: tools/check-references.ts → resolveAddress
 */
test("an address with a broken %-code is refused with a clear message", () => {
  const run = checkSite(withManifest(JSON.stringify({ icons: [{ src: "app-icon/a%E0%A4%A.png" }] })));
  expect(run.output).toContain("refers to app-icon/a%E0%A4%A.png, whose %-codes are broken");
  expect(run.output).not.toContain("URIError");
  expect(run.code).toBe(1);
});

/**
 * What: An SVG the site reaches may hold no script, event handler, embedded HTML, or javascript: address.
 * How: Link the page to an SVG holding each in turn; expect a failed run naming the file.
 *      Then link a plain SVG; expect a pass.
 * Interface: tools/check-references.ts → referencesIn (ACTIVE_SVG)
 * Threat: Script inside an SVG (stored XSS), run when the SVG is opened by itself.
 * Hazard: Code from a published file would run under the app's address, outside its security policy.
 */
test("an SVG that could run code is refused", () => {
  const page = GOOD_SITE["index.html"] + '\n<link rel="icon" href="app-icon/icon.svg" />';
  const svgs = [
    "<svg><script>alert(1)</script></svg>",
    '<svg><rect onclick="alert(1)" /></svg>',
    "<svg><foreignObject><p>text</p></foreignObject></svg>",
    '<svg><a href="javascript:alert(1)"><rect /></a></svg>',
    // The tricks found by plan PR 3's security review: a prefix, a character code, a tab, a prefixed event.
    '<svg xmlns:h="http://www.w3.org/1999/xhtml"><h:script>alert(1)</h:script></svg>',
    "<svg><svg:foreignObject><p>text</p></svg:foreignObject></svg>",
    '<svg><a href="&#106;avascript:alert(1)"><rect /></a></svg>',
    '<svg><a href="java\tscript:alert(1)"><rect /></a></svg>',
    '<svg><rect xlink:onclick="alert(1)" /></svg>',
  ];
  for (const svg of svgs) {
    const run = checkSite({ ...GOOD_SITE, "index.html": page, "app-icon/icon.svg": svg });
    expect(run.output).toContain(
      "site/app-icon/icon.svg holds a script, an event handler, embedded HTML, or a &# code",
    );
    expect(run.code).not.toBe(0);
  }

  const plain = '<svg viewBox="0 0 10 10"><rect width="10" height="10" fill="#1a73e8" /></svg>';
  const run = checkSite({ ...GOOD_SITE, "index.html": page, "app-icon/icon.svg": plain });
  expect(run.code).toBe(0);
});

/**
 * What: The icons in site/icons/, which no written reference reaches (the app names them while it runs),
 *       are checked too: one that could run code stops the build; plain ones pass.
 * How: A good site with a plain icon in site/icons/; expect a pass. Add an icon holding a script; expect
 *      a failed run naming it.
 * Interface: tools/check-references.ts → RUN_TIME_FOLDER → referencesIn (ACTIVE_SVG)
 * Threat: Script inside a published SVG (stored XSS), reached by opening the file by itself.
 * Hazard: The script would run under the app's address, outside its security policy, and could read the kept trip.
 */
test("an icon the app names while it runs is checked too", () => {
  const plain = '<svg viewBox="0 0 10 10"><rect width="10" height="10" fill="#ffffff" /></svg>';
  const good = checkSite({ ...GOOD_SITE, "icons/museum.svg": plain });
  expect(good.code).toBe(0);

  const bad = checkSite({ ...GOOD_SITE, "icons/museum.svg": plain, "icons/evil.svg": "<svg><script>x</script></svg>" });
  expect(bad.output).toContain("site/icons/evil.svg holds a script");
  expect(bad.code).not.toBe(0);
});
