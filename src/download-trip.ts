// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// "Download a trip" (DESIGN.md sections 3.1 and 12.1, plan PR 28): lists the trips in trip-db's
// registry.json, and downloads the one the user taps, then hands its text to "Add local trip"'s
// checker. trip-db is published at the app's own address, so the security policy allows it.
// The list itself, by place or all at once, is shown by src/trip-list.ts (plan PR 25).

import { MAX_FILE_SIZE, TOO_LARGE } from "./format/check-trip.ts";
import { type ListedTrip, OTHER_PLACES } from "./trip-places.ts";

/** trip-db's address, on the app's own website (DESIGN.md section 12.1). */
const TRIP_DB = "/trip-db/";

/** A trip's file in trip-db: only lowercase names, digits, "-", and folders under trips/. */
const TRIP_FILE = /^trips\/[a-z0-9-]+(?:\/[a-z0-9-]+)*\.json$/;

/** The most trips the list shows, so a huge registry cannot fill the screen or the memory. */
const MAX_TRIPS = 200;

/** The page's elements "Download a trip" needs, and where its file goes; given by main.ts. */
export type DownloadTripParts = {
  /** Shows the trips in the list's views (src/trip-list.ts). */
  showList: (trips: ListedTrip[]) => void;
  /** Goes one step back in the tray (src/tray.ts). */
  closeList: () => void;
  showMessage: (text: string) => void;
  /** Called with a downloaded trip's text, to be checked like a picked file. */
  onText: (text: string) => Promise<void>;
};

/** A text field of a registry entry, or "" when it is missing or not text. */
function textField(entry: object, name: string): string {
  const value: unknown = Reflect.get(entry, name);
  return typeof value === "string" ? value : "";
}

/**
 * Reads one registry entry; null when it lacks a title, or its file is not a trip file in trip-db. A trip
 * with no region is placed under "Other places"; one with no country name under its country code, or else
 * under "Other places" too.
 */
function readEntry(entry: unknown): ListedTrip | null {
  // prettier-ignore
  if ((typeof entry !== "object") || (entry === null)) return null;
  const title: unknown = Reflect.get(entry, "title");
  const file: unknown = Reflect.get(entry, "file");
  // prettier-ignore
  if ((typeof title !== "string") || (typeof file !== "string")) return null;
  if (!TRIP_FILE.test(file)) return null; // never a path that leaves trip-db's trips/
  const region = textField(entry, "region");
  const countryName = textField(entry, "countryName");
  const country = countryName === "" ? textField(entry, "country") : countryName;
  return {
    title,
    city: textField(entry, "city"),
    region: region === "" ? OTHER_PLACES : region,
    country: country === "" ? OTHER_PLACES : country, // never an empty row (security review of plan PR 25)
    file,
  };
}

/** The registry's trips that can be shown; entries in a wrong form are left out. */
function readRegistry(data: unknown): ListedTrip[] {
  // prettier-ignore
  if ((typeof data !== "object") || (data === null)) return [];
  const entries: unknown = Reflect.get(data, "trips");
  if (!Array.isArray(entries)) return [];
  const trips: ListedTrip[] = [];
  for (const entry of entries.slice(0, MAX_TRIPS)) {
    const trip = readEntry(entry);
    if (trip !== null) trips.push(trip);
  }
  return trips;
}

/**
 * Says whether the server announces a file over MAX_FILE_SIZE, so it is refused before it is read, as a
 * picked file is (security review of plan PR 28, finding 4). A missing or unreadable size gives NaN, which
 * is never larger; such a file, or one sent compressed, is still refused by the checker's own rule I1.
 */
function isTooLarge(response: Response): boolean {
  const size = Number(response.headers.get("content-length"));
  return size > MAX_FILE_SIZE;
}

/** "Trip list" (opened from "Add trip", src/trips-view.ts): the registry's download, and one trip's. */
export class DownloadTrip {
  constructor(private readonly parts: DownloadTripParts) {}

  /** Downloads the registry, and shows its trips. */
  open = async (): Promise<void> => {
    try {
      const response = await fetch(`${TRIP_DB}registry.json`, { cache: "no-cache" });
      if (!response.ok) throw new Error(`registry: ${response.status}`);
      const data: unknown = await response.json();
      const trips = readRegistry(data);
      // An empty panel would not say why: a message says it instead.
      if (trips.length === 0) {
        this.parts.showMessage("There are no trips in the trip list yet.");
        return;
      }
      this.parts.showList(trips);
    } catch {
      // No connection, or a broken registry: the user can try again later.
      this.parts.showMessage("The trip list could not be downloaded. Check the connection and try again.");
    }
  };

  /** Closes the list's open steps, then downloads one trip's file and hands it to the checker. */
  download = async (file: string, steps: number): Promise<void> => {
    for (let step = 0; step < steps; step++) this.parts.closeList();
    let text: string;
    try {
      const response = await fetch(`${TRIP_DB}${file}`, { cache: "no-cache" });
      if (!response.ok) throw new Error(`${file}: ${response.status}`);
      if (isTooLarge(response)) {
        this.parts.showMessage(TOO_LARGE.message);
        return;
      }
      text = await response.text();
    } catch {
      this.parts.showMessage("The trip could not be downloaded. Check the connection and try again.");
      return;
    }
    await this.parts.onText(text);
  };
}
