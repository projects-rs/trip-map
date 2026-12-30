// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// The trip file, format 3.2 (DESIGN.md section 10), as TypeScript types: the same fields as
// schema/trip-3.2.json, so the compiler catches a misspelled field in the app's own code.
// Plain data, never classes (AGENTS.md, question 2). A file read from outside is checked by
// the trip checker before it is treated as a Trip (section 10.2).

/**
 * The trip format the app writes and reads (DESIGN.md section 11.1): the one place its number is written.
 * A new version changes this line, adds its schema file (schema/trip-<version>.json), and updates DESIGN.md's
 * example; the format test fails until all three agree.
 */
export const FORMAT_VERSION = "3.2";

/** Its major part: a file of the same major opens, a newer major does not. */
export const FORMAT_MAJOR = Number(FORMAT_VERSION.split(".")[0]);

/** Where the trip is: the trip list is sorted by country and city (section 3.1). */
export type Place = {
  /** An ISO 3166 two-letter code, such as "ES"; the app shows the name in the user's language. */
  country: string;
  city?: string;
  /** An IANA time zone, such as "Europe/Madrid": open or closed is worked out in it. */
  timezone: string;
};

/** A map position and zoom, where the map opens. */
export type View = { lat: number; lng: number; zoom: number };

/** A rectangle on the map: the group's offline area (section 7.4). */
export type Area = { south: number; west: number; north: number; east: number };

/** One day's periods, such as "09:00-13:00, 16:00-20:00"; a day left out is closed. */
export type DayHours = string;

/** Opening hours: per weekday, with single closed days; or "always" (section 10). */
export type Hours =
  | "always"
  | {
      mon?: DayHours;
      tue?: DayHours;
      wed?: DayHours;
      thu?: DayHours;
      fri?: DayHours;
      sat?: DayHours;
      sun?: DayHours;
      closedDates?: string[];
    };

/** A place on the map. */
export type Site = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  /** An icon ID from the icon set named in the trip's iconSetVersion. */
  icon: string;
  address?: string;
  desc?: string;
  /** A note by the trip's users, shown on the card; in a group trip every member sees it (format 3.1). */
  note?: string;
  /** Only https links (section 14.3.2). */
  url?: string;
  /** A public place's phone number, such as "+34 900 000 000"; the card calls it (never on a home site). */
  phone?: string;
  /** A public place's WhatsApp number, with its country code, such as "+34 600 000 000"; the card opens a chat (format 3.2). */
  whatsapp?: string;
  /** A public place's e-mail address; the card opens the mail app with it (never on a home site). */
  email?: string;
  hours?: Hours;
  /** false: made by AI and not yet checked; the card says so (section 8.4). */
  verified?: boolean;
  /** "osm": details from OpenStreetMap; the card credits it (section 14.1). */
  source?: "osm";
  /** When last added or changed, in UTC: information only; in a group trip the server orders changes (section 9.4). */
  changed?: string;
  /** Seen only by the group; never in a public trip (section 9.4). */
  groupOnly?: boolean;
};

/** One entry of a legend, such as "Fri 11": its color, and its sites in display order. */
export type Entry = { id: string; name: string; color: string; sites: string[] };

/** A way to color and group the sites, such as "Day" or "Category". */
export type Legend = { id: string; name: string; entries: Entry[] };

/** A trip file, format 3.x. */
export type Trip = {
  formatVersion: string;
  iconSetVersion: string;
  revision: number;
  /** The trip's permanent identity; added by the app when missing. */
  uid?: string;
  id: string;
  title: string;
  subtitle?: string;
  place: Place;
  /**
   * When the trip was first made, and when its content last changed, in UTC. The format has no
   * dates of travel: they would tell others when a home is empty (DESIGN.md sections 10, 14.2).
   */
  created?: string;
  changed?: string;
  copyright?: string;
  /** An SPDX short code, such as "CC-BY-4.0". */
  license?: string;
  credits?: string[];
  start?: View;
  offlineArea?: Area;
  sites: Site[];
  legends: Legend[];
};
