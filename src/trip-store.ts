// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Keeps the open trip on the phone, in the browser's storage for this app, so it is there again the
// next time the app opens (plan PR 28). One trip only, for now: the next trip added replaces it;
// several trips come in plan PR 17. The trip never leaves the phone (DESIGN.md section 14.2).

/** The one place the trip is kept: its file's text, exactly as it was added. */
const TRIP_KEY = "trip-map.trip";

/**
 * Keeps a trip's text on the phone.
 *
 * @returns  false when the browser refused: storage off, or full.
 */
export function saveTripText(storage: Storage | null, text: string): boolean {
  if (storage === null) return false;
  try {
    storage.setItem(TRIP_KEY, text);
    return true;
  } catch {
    return false; // the browser refused (storage full or blocked): the caller tells the user
  }
}

/**
 * The kept trip's text, or null when there is none. The caller checks it again, as if it were a new
 * file: a kept text may have been changed outside the app, or a newer app may know a new rule.
 */
export function loadTripText(storage: Storage | null): string | null {
  if (storage === null) return null;
  try {
    return storage.getItem(TRIP_KEY);
  } catch {
    return null; // the browser refused to read: start with no trip, as on a first visit
  }
}
