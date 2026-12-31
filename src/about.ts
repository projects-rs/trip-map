// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Settings and About (docs/GUI.md, screen 13, flow 39; plan PR 38): the More view's one item, and the About
// view's two steps, Privacy (DESIGN.md section 14.2) and Notices (section 14.1). Their text is fixed in
// index.html, so nothing from outside is shown; only the version is set here, from package.json.

import { APP_VERSION } from "./app-version.ts";

/** The page's elements of More and About, and how to open a view as the tray's next step; given by main.ts. */
export type AboutParts = {
  aboutChoice: HTMLButtonElement;
  version: HTMLElement;
  privacyChoice: HTMLButtonElement;
  noticesChoice: HTMLButtonElement;
  showView: (view: string) => void;
};

/** Writes the version, and connects More → Settings and About → Privacy or Notices, each one step further. */
export function connectAbout(parts: AboutParts): void {
  parts.version.textContent = `Version ${APP_VERSION}`;
  parts.aboutChoice.addEventListener("click", () => parts.showView("about"));
  parts.privacyChoice.addEventListener("click", () => parts.showView("privacy"));
  parts.noticesChoice.addEventListener("click", () => parts.showView("notices"));
}
