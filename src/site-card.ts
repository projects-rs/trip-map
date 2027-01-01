// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// The site card (DESIGN.md section 6; docs/GUI.md, screen 8; plan PR 12): a tap on a pin shows its site in
// the tray at half height. Every text comes from the trip, so it is set only as plain text (section 14.3).
// Website, Call, WhatsApp, and E-mail show only when the site has them; Navigate and Copy always, first.
// Copy puts the site's details on the clipboard (section 6.1). Navigate, and a tap on the address, open the
// navigation panel (section 7.1). While the blue dot is on, the walk comes a moment later, under the address.

import type { Legend, Site, Trip } from "./format/trip.ts";
import iconSet from "../icons/icons.json" with { type: "json" };
import { entryColor } from "./pin-slices.ts";
import { hoursStatus, weeklyHours } from "./opening-hours.ts";
import { walkText, type Walk } from "./route.ts";

/** What Copy says, and for how long, in milliseconds: about 2 seconds (DESIGN.md section 6.1). */
const COPIED = "Copied";
const COPIED_MS = 2000;

/** What Copy says when the browser refuses the clipboard: how to copy by hand instead (section 6.1). */
const NOT_COPIED = "Could not copy. Press and hold a line to copy it.";

/** The name of each icon of the app's set, the card's first line under the name ("History / monument"). */
const ICON_NAMES = new Map<string, string>();
for (const icon of iconSet.icons) ICON_NAMES.set(icon.id, icon.name);

/** Finds what is not a digit or "+" in a phone number: the dialer gets only those (DESIGN.md section 6). */
const NOT_DIALED = /[^0-9+]/g;

/** Finds what is not a digit: a WhatsApp link takes the digits only, with no "+" (DESIGN.md section 6). */
const NOT_DIGIT = /[^0-9]/g;

/** Finds a whole WhatsApp number as the schema allows it: "+", a country code, digits, spaces, ( ) and -. */
const WHATSAPP_SHAPE = /^\+[0-9][0-9 ()-]{4,23}$/;

/** WhatsApp's own public link to a chat with a number (DESIGN.md section 6): the number's digits follow it. */
const WHATSAPP_CHAT = "https://wa.me/";

/** Finds a character that could add a part to a mail link (?cc=, &body=, %-codes, #) or a second address (, ;). */
const MAIL_EXTRA = /[?&%#:;,/\\\s]/;

/** The card's elements (index.html), and what it asks of the others. */
export type SiteCardParts = {
  name: HTMLElement;
  kind: HTMLElement;
  status: HTMLElement;
  address: HTMLButtonElement;
  /** The walk line, "450 m · 6 min walk" (DESIGN.md section 6, item 3). */
  walk: HTMLElement;
  /** The numbers as text, so the user sees where Call and WhatsApp lead before tapping (DESIGN.md section 6). */
  phone: HTMLElement;
  whatsappNumber: HTMLElement;
  labels: HTMLElement;
  navigateButton: HTMLButtonElement;
  copyButton: HTMLButtonElement;
  websiteLink: HTMLAnchorElement;
  callLink: HTMLAnchorElement;
  whatsappLink: HTMLAnchorElement;
  emailLink: HTMLAnchorElement;
  desc: HTMLElement;
  note: HTMLElement;
  noteText: HTMLElement;
  hours: HTMLUListElement;
  /** Shows a short message; shownMs, how long, when not the usual time. */
  showMessage: (text: string, shownMs?: number) => void;
  /** Opens the card's view in the tray, always at half height (docs/GUI.md, screen 8). */
  openCard: () => void;
  /** A legend label's tap (UI-26): its legend becomes active, showing only that entry (src/legend.ts). */
  onLabel: (legend: Legend, entryId: string) => void;
  /** Navigate, and a tap on the address: opens the navigation panel (src/navigation.ts). */
  onNavigate: (site: Site) => void;
  /** Asks for the walk to a site; null, with nothing sent, while the blue dot is off (DESIGN.md section 6). */
  walkTo: (site: Site) => Promise<Walk | null> | null;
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
 * The WhatsApp chat's address: WhatsApp's link and the number's digits only, with no ?text= or anything a trip
 * adds. WhatsApp wants the number with its country code and no "+", which the schema requires (format 3.2). A
 * trip kept on the phone is read back without a full check (section 14.2), so a value of another shape, such as
 * one with ?text= after the number, gets no button at all rather than being trimmed.
 */
export function whatsappOf(site: Site): string | undefined {
  if (site.whatsapp === undefined) return undefined;
  if (!WHATSAPP_SHAPE.test(site.whatsapp)) return undefined;
  const digits = site.whatsapp.replace(NOT_DIGIT, "");
  if (digits === "") return undefined; // nothing left to chat with
  return `${WHATSAPP_CHAT}${digits}`;
}

/**
 * What Copy puts on the clipboard (DESIGN.md section 6.1): the name, the address, the website, and the phone
 * number, each on its own line, leaving out what the site has none of. Never the position instead of a missing
 * address (the owner's decision), and only an https website, as on the card.
 */
export function copyText(site: Site): string {
  const lines = [site.name];
  if (site.address !== undefined) lines.push(site.address);
  const website = websiteOf(site);
  if (website !== undefined) lines.push(website);
  if (site.phone !== undefined) lines.push(site.phone);
  return lines.join("\n");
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
  /** The site the card shows, for Copy. */
  private site: Site | undefined;

  constructor(private readonly parts: SiteCardParts) {
    parts.navigateButton.addEventListener("click", this.onNavigate);
    parts.copyButton.addEventListener("click", this.onCopy);
    parts.address.addEventListener("click", this.onNavigate);
  }

  /** The trip whose sites the card shows: its time zone and legends. */
  setTrip(trip: Trip): void {
    this.trip = trip;
  }

  /** A pin's tap: fills the card with its site and opens it at half height. */
  show = (site: Site): void => {
    this.site = site;
    const parts = this.parts;
    setText(parts.name, site.name);
    setText(parts.kind, ICON_NAMES.get(site.icon));
    setText(parts.address, site.address ?? `${site.lat}, ${site.lng}`);
    setText(parts.walk, undefined); // until this site's walk comes
    this.showWalk(site);
    // Each number shows only with its button; WhatsApp's only when it is not the phone number again
    const hasCall = callOf(site) !== undefined;
    setText(parts.phone, hasCall ? `Phone ${site.phone}` : undefined);
    const isOtherNumber = site.whatsapp !== site.phone;
    const showWhatsapp = whatsappOf(site) !== undefined && isOtherNumber;
    setText(parts.whatsappNumber, showWhatsapp ? `WhatsApp ${site.whatsapp}` : undefined);
    setText(parts.desc, site.desc);
    setText(parts.noteText, site.note);
    parts.note.hidden = site.note === undefined;
    setLink(parts.websiteLink, websiteOf(site));
    setLink(parts.callLink, callOf(site));
    setLink(parts.whatsappLink, whatsappOf(site));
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

  /**
   * Copy: puts the site's details on the clipboard and says "Copied" for about 2 seconds. The browser may
   * refuse (no permission, or an old browser); then the message says how to copy by hand.
   */
  private onCopy = async (): Promise<void> => {
    if (this.site === undefined) return;
    try {
      await navigator.clipboard.writeText(copyText(this.site));
      this.parts.showMessage(COPIED, COPIED_MS);
    } catch {
      // Refused or unavailable: nothing was copied, so the user copies a line by hand
      this.parts.showMessage(NOT_COPIED);
    }
  };

  /** Navigate, and a tap on the address (DESIGN.md section 7.1). */
  private onNavigate = (): void => {
    if (this.site !== undefined) this.parts.onNavigate(this.site);
  };

  /**
   * The walk line: asked when the card opens, shown when the answer comes, unless the card shows another
   * site by then. No line with the blue dot off, no connection, or no answer; never a straight-line guess.
   */
  private async showWalk(site: Site): Promise<void> {
    const asking = this.parts.walkTo(site);
    if (asking === null) return;
    const walk = await asking;
    // prettier-ignore
    if ((walk === null) || (this.site !== site)) return;
    setText(this.parts.walk, walkText(walk));
  }
}
