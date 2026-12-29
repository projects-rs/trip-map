// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// The site card (DESIGN.md section 6; docs/GUI.md, screen 8; plan PR 12): a tap on a pin shows its site in
// the tray at half height. Every text comes from the trip, so it is set only as plain text (section 14.3).
// Website, Call, and E-mail show only when the site has them; Navigate and Copy always, first. Until plan
// PR 13 builds them, Navigate and Copy are grey and say "Coming soon" (docs/GUI.md, section 5).

import type { Legend, Site, Trip } from "./format/trip.ts";
import iconSet from "../icons/icons.json" with { type: "json" };
import { entryColor } from "./pin-slices.ts";
import { hoursStatus, weeklyHours } from "./opening-hours.ts";

/** What a grey button says (docs/GUI.md, section 5). */
const COMING_SOON = "Coming soon";

/** The name of each icon of the app's set, the card's first line under the name ("History / monument"). */
const ICON_NAMES = new Map<string, string>();
for (const icon of iconSet.icons) ICON_NAMES.set(icon.id, icon.name);

/** Finds what is not a digit or "+" in a phone number: the dialer gets only those (DESIGN.md section 6). */
const NOT_DIALED = /[^0-9+]/g;

/** Finds a character that could add a part to a mail link (?cc=, &body=, %-codes, #) or a second address (, ;). */
const MAIL_EXTRA = /[?&%#:;,/\\\s]/;

/** The card's elements (index.html), and what it asks of the others. */
export type SiteCardParts = {
  name: HTMLElement;
  kind: HTMLElement;
  status: HTMLElement;
  address: HTMLButtonElement;
  labels: HTMLElement;
  navigateButton: HTMLButtonElement;
  copyButton: HTMLButtonElement;
  websiteLink: HTMLAnchorElement;
  callLink: HTMLAnchorElement;
  emailLink: HTMLAnchorElement;
  desc: HTMLElement;
  note: HTMLElement;
  noteText: HTMLElement;
  hours: HTMLUListElement;
  showMessage: (text: string) => void;
  /** Opens the card's view in the tray, always at half height (docs/GUI.md, screen 8). */
  openCard: () => void;
  /** A legend label's tap (UI-26): its legend becomes active, showing only that entry (src/legend.ts). */
  onLabel: (legend: Legend, entryId: string) => void;
};

/** Sets an element's text, and hides it when there is none (DESIGN.md section 6: a line with no value is hidden). */
function setText(element: HTMLElement, text: string | undefined): void {
  element.textContent = text ?? "";
  element.hidden = text === undefined;
}

/**
 * Points a link at an address the app built from a checked value, or hides it. A link with no value is
 * hidden, not grey (the owner's decision, DESIGN.md section 6).
 */
function setLink(link: HTMLAnchorElement, address: string | undefined): void {
  if (address === undefined) {
    link.removeAttribute("href");
    link.hidden = true;
    return;
  }
  link.href = address;
  link.hidden = false;
}

/**
 * The website, only when it is an https address: the checker already refused any other (rule R1), and this
 * second wall keeps a javascript: link from ever reaching the page (DESIGN.md section 14.3).
 */
export function websiteOf(site: Site): string | undefined {
  const isSecure = site.url?.startsWith("https://") ?? false;
  return isSecure ? site.url : undefined;
}

/** The dialer's address: tel: and the number's digits and "+" only, never anything a trip adds. */
export function callOf(site: Site): string | undefined {
  if (site.phone === undefined) return undefined;
  const digits = site.phone.replace(NOT_DIALED, "");
  if (digits === "") return undefined; // nothing left to dial
  return `tel:${digits}`;
}

/**
 * The mail app's address: mailto: and the address alone, so no ?cc= or body= can ride on it (DESIGN.md section
 * 6). The schema allows only plain address characters, but a trip kept on the phone is read back without a
 * full check (section 14.2), so the card checks again and shows no button for an address with extras.
 */
export function emailOf(site: Site): string | undefined {
  if (site.email === undefined) return undefined;
  if (MAIL_EXTRA.test(site.email)) return undefined;
  return `mailto:${site.email}`;
}

/** The card of one site at a time: filled from the open trip each time a pin is tapped. */
export class SiteCard {
  private trip: Trip | undefined;

  constructor(private readonly parts: SiteCardParts) {
    parts.navigateButton.addEventListener("click", this.comingSoon);
    parts.copyButton.addEventListener("click", this.comingSoon);
    parts.address.addEventListener("click", this.comingSoon); // opens Navigate, plan PR 13
  }

  /** The trip whose sites the card shows: its time zone and legends. */
  setTrip(trip: Trip): void {
    this.trip = trip;
  }

  /** A pin's tap: fills the card with its site and opens it at half height. */
  show = (site: Site): void => {
    const parts = this.parts;
    setText(parts.name, site.name);
    setText(parts.kind, ICON_NAMES.get(site.icon));
    setText(parts.address, site.address ?? `${site.lat}, ${site.lng}`);
    setText(parts.desc, site.desc);
    setText(parts.noteText, site.note);
    parts.note.hidden = site.note === undefined;
    setLink(parts.websiteLink, websiteOf(site));
    setLink(parts.callLink, callOf(site));
    setLink(parts.emailLink, emailOf(site));
    this.showHours(site);
    this.showLabels(site);
    parts.openCard();
  };

  /** The status now, at the trip's place, and the weekly hours; none when the hours are unknown. */
  private showHours(site: Site): void {
    const timeZone = this.trip?.place.timezone ?? "UTC";
    const status = hoursStatus(site.hours, new Date(), timeZone);
    setText(this.parts.status, status?.text);
    this.parts.status.dataset["kind"] = status?.kind ?? "";
    const rows: HTMLLIElement[] = [];
    if (site.hours !== undefined) {
      for (const line of weeklyHours(site.hours)) {
        const row = document.createElement("li");
        row.textContent = `${line.day} ${line.hours}`;
        rows.push(row);
      }
    }
    this.parts.hours.replaceChildren(...rows);
    this.parts.hours.hidden = rows.length === 0;
  }

  /** Every entry the site is in, in every legend, each with its color (DESIGN.md section 5.1). */
  private showLabels(site: Site): void {
    const labels: HTMLButtonElement[] = [];
    const legends = this.trip?.legends ?? [];
    for (const legend of legends) {
      for (const entry of legend.entries) {
        if (!entry.sites.includes(site.id)) continue;
        const dot = document.createElement("span");
        dot.className = "legend-dot";
        dot.style.background = entryColor(entry.color); // a checked color, never the trip's text
        const name = document.createElement("span");
        name.textContent = entry.name;
        const label = document.createElement("button");
        label.type = "button";
        label.className = "card-label";
        label.append(dot, name);
        label.addEventListener("click", () => this.parts.onLabel(legend, entry.id));
        labels.push(label);
      }
    }
    this.parts.labels.replaceChildren(...labels);
  }

  /** Navigate and Copy until plan PR 13 (docs/GUI.md, section 5). */
  private comingSoon = (): void => {
    this.parts.showMessage(COMING_SOON);
  };
}
