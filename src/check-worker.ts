// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// The trip checker's background thread on the phone (DESIGN.md section 10.2): it receives a trip's
// text and context, checks it, and sends the result back, so the screen never freezes while it works.
// The build packs it as its own file, site/js/check-worker.js; src/check-in-background.ts starts it.

import { checkTrip, type CheckContext } from "./format/check-trip.ts";

/** The contexts a message may ask for; anything else is checked as the strictest, "public". */
const CONTEXTS: CheckContext[] = ["own", "group", "public"];

self.onmessage = (event: MessageEvent<unknown>): void => {
  const message = event.data;
  // prettier-ignore
  if ((typeof message !== "object") || (message === null)) return; // only our own app sends here
  const text: unknown = Reflect.get(message, "text");
  const asked: unknown = Reflect.get(message, "context");
  if (typeof text !== "string") return;
  const context = CONTEXTS.find((known) => known === asked) ?? "public";
  self.postMessage(checkTrip(text, context));
};
