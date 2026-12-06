// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// "Download a trip" (DESIGN.md sections 3.1 and 12.1, plan PR 28): lists the trips in trip-db's
// registry.json, and downloads the one the user taps, then hands its text to "Add local trip"'s
// checker. trip-db is published at the app's own address, so the security policy allows it.
// A simple first form of step 6's trip list.

import { MAX_FILE_SIZE, TOO_LARGE } from "./format/check-trip.ts";

/** trip-db's address, on the app's own website (DESIGN.md section 12.1). */
const TRIP_DB = "/trip-db/";

/** A trip's file in trip-db: only lowercase names, digits, "-", and folders under trips/. */
const TRIP_FILE = /^trips\/[a-z0-9-]+(?:\/[a-z0-9-]+)*\.json$/;

/** The most trips the list shows, so a huge registry cannot fill the screen or the memory. */
const MAX_TRIPS = 200;

/** One trip of the registry, as the list shows it. */
type RegistryTrip = { title: string; city: string; file: string };

/** The page's elements "Download a trip" needs, and where its file goes; given by main.ts. */
export type DownloadTripParts = {
  panel: HTMLElement;
  list: HTMLUListElement;
  closeButton: HTMLButtonElement;
  showMessage: (text: string) => void;
  /** Called with a downloaded trip's text, to be checked like a picked file. */
  onText: (text: string) => Promise<void>;
};

/** Reads one registry entry; null when it lacks a title, or its file is not a trip file in trip-db. */
function readEntry(entry: unknown): RegistryTrip | null {
  // prettier-ignore
  if ((typeof entry !== "object") || (entry === null)) return null;
  const title: unknown = Reflect.get(entry, "title");
  const city: unknown = Reflect.get(entry, "city");
  const file: unknown = Reflect.get(entry, "file");
  // prettier-ignore
  if ((typeof title !== "string") || (typeof file !== "string")) return null;
  if (!TRIP_FILE.test(file)) return null; // never a path that leaves trip-db's trips/
  return { title, city: typeof city === "string" ? city : "", file };
}

/** The registry's trips that can be shown; entries in a wrong form are left out. */
function readRegistry(data: unknown): RegistryTrip[] {
  // prettier-ignore
  if ((typeof data !== "object") || (data === null)) return [];
  const entries: unknown = Reflect.get(data, "trips");
  if (!Array.isArray(entries)) return [];
  const trips: RegistryTrip[] = [];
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

/** "Trip list" (opened from the "Add trip" card, src/trip-menu.ts) and the download of one trip. */
export class DownloadTrip {
  constructor(private readonly parts: DownloadTripParts) {
    parts.closeButton.addEventListener("click", this.onClose);
  }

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
      this.showList(trips);
    } catch {
      // No connection, or a broken registry: the user can try again later.
      this.parts.showMessage("The trip list could not be downloaded. Check the connection and try again.");
    }
  };

  /** Fills the list: each trip as a button with its title and city, as plain text (DESIGN.md section 14.3). */
  private showList(trips: RegistryTrip[]): void {
    const items: HTMLLIElement[] = [];
    for (const trip of trips) {
      const choice = document.createElement("button");
      choice.type = "button";
      choice.textContent = trip.city === "" ? trip.title : `${trip.title} (${trip.city})`;
      choice.addEventListener("click", () => void this.download(trip.file));
      const item = document.createElement("li");
      item.append(choice);
      items.push(item);
    }
    this.parts.list.replaceChildren(...items);
    this.parts.panel.hidden = false;
  }

  /** Downloads one trip's file and hands it to the checker. */
  private async download(file: string): Promise<void> {
    this.onClose();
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
  }

  private onClose = (): void => {
    this.parts.panel.hidden = true;
  };
}
