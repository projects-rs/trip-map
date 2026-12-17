// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Keeps the open trip on the phone, in the browser's storage for this app, so it is there again the
// next time the app opens (plan PR 28). One trip only, for now: the next trip added replaces it;
// several trips come in plan PR 17. The trip never leaves the phone (DESIGN.md section 14.2).

import { APP_VERSION } from "./app-version.ts";
import type { Trip } from "./format/trip.ts";

/** The one place the trip is kept: its file's text, exactly as the user accepted it. */
const TRIP_KEY = "trip-map.trip";

/**
 * The app's version when the user accepted the kept trip: the trip passed that version's full check, so the
 * same version trusts it, and only an update checks it again (DESIGN.md section 10.2).
 */
const ACCEPTED_KEY = "trip-map.accepted-version";

/**
 * The kept trip at start-up. trip is the trip, ready to show, when this version of the app accepted it;
 * null when it must go through the full check first: after an update, when no version was kept (a trip kept
 * before plan PR 34), or when its text is not JSON.
 */
export type KeptTrip = { text: string; trip: Trip | null };

/**
 * Keeps a trip's text on the phone, with the app's version that accepted it. Called only for a trip
 * that passed the full check and that the user accepted, so everything kept here is verified.
 *
 * @returns  false when the browser refused: storage off, or full.
 */
export function saveTripText(storage: Storage | null, text: string): boolean {
  if (storage === null) return false;
  try {
    storage.setItem(TRIP_KEY, text);
    storage.setItem(ACCEPTED_KEY, APP_VERSION);
    return true;
  } catch {
    return false; // the browser refused (storage full or blocked): the caller tells the user
  }
}

/** The kept trip, or null when there is none, or the browser refused to read (as on a first visit). */
export function loadKeptTrip(storage: Storage | null): KeptTrip | null {
  if (storage === null) return null;
  let text: string | null;
  let version: string | null;
  try {
    text = storage.getItem(TRIP_KEY);
    version = storage.getItem(ACCEPTED_KEY);
  } catch {
    return null; // the browser refused to read: start with no trip, as on a first visit
  }
  if (text === null) return null;
  if (version !== APP_VERSION) return { text, trip: null }; // updated, or kept before plan PR 34
  return { text, trip: readTrusted(text) };
}

/**
 * Reads a kept text this version of the app already checked in full, with no check again: it is only
 * decoded (DESIGN.md section 10.2). null when it is not JSON, or not an object: changed outside the app,
 * so the caller sends it through the full check instead.
 */
function readTrusted(text: string): Trip | null {
  let trip: Trip;
  try {
    // JSON.parse returns TypeScript's "anything", taken as a Trip without a check, on purpose: only this app
    // writes here, after the full check (the owner's decision, plan PR 34; the shared address: section 14.2).
    trip = JSON.parse(text);
  } catch {
    return null; // not JSON
  }
  // prettier-ignore
  if ((typeof trip !== "object") || (trip === null)) return null;
  return trip;
}
