// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Checks a trip's positions against OpenStreetMap (DESIGN.md section 10.1, plan PR 31): the checker sees
// only a position's form, not whether it is true (rule I4). For each site it searches OpenStreetMap's
// search service, Nominatim, for the site's name in the trip's city and country, and lists every site
// more than MAX_DISTANCE_M away from what it finds, not found, or not written with 6 decimals.
//
// Nominatim's rules (https://operations.osmfoundation.org/policies/nominatim/): at most one request a
// second, a name that says which program asks, and answers kept so a place is not asked twice. They are
// kept in CACHE, in the folder it runs from, never committed (.gitignore). What it sends: each site's name,
// the trip's city and country code. It checks only a trip ready to be public (the checker's public rules),
// so it never sends the names of a private trip's places (security review of plan PR 31, finding 3).
//
// Runs when a person or an agent starts it, and in trip-db's check on a pull request, for the trips it adds
// or changes, as notes that never fail that check (DESIGN.md section 12.1); there the workflow keeps CACHE
// between runs.
//
// Run with: node tools/check-coordinates.ts <trip file>

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { checkTrip } from "../src/format/check-trip.ts";
import type { Site, Trip } from "../src/format/trip.ts";

/** A site farther than this from what OpenStreetMap finds is listed, in meters (the owner's decision). */
const MAX_DISTANCE_M = 50;

/** The decimals of a position: 6 is about 10 cm (the owner's decision, DESIGN.md section 10.1). */
const DECIMALS = 6;

/** Nominatim's search address; tests give a server on this computer instead (GEOCODER_URL). */
const SEARCH_URL = "https://nominatim.openstreetmap.org/search";

/** How this tool names itself to Nominatim, as its rules ask: the program, never the person. */
const USER_AGENT = "trip-map-check-coordinates (https://github.com/projects-rs/trip-map)";

/** Time between two requests, a little over Nominatim's one second. */
const PAUSE_MS = 1100;

/** The file of answers already received, relative to the folder the tool runs from. */
const CACHE = ".cache/check-coordinates.json";

/** The earth's mean radius, in meters, for the distance between two positions. */
const EARTH_RADIUS_M = 6_371_000;

/** A place OpenStreetMap found, or null when it found none. */
type Found = { lat: number; lng: number; name: string } | null;

/** The search address: Nominatim's, or, for tests, a server on this computer only. */
function searchUrl(): string {
  const local = process.env["GEOCODER_URL"] ?? "";
  if (!URL.canParse(local)) return SEARCH_URL;
  const address = new URL(local);
  // prettier-ignore
  const isThisComputer = (address.protocol === "http:") && (address.hostname === "127.0.0.1");
  return isThisComputer ? local : SEARCH_URL;
}

/** The distance between two positions in meters, along the earth's surface (the haversine formula). */
function distanceM(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRadians = Math.PI / 180;
  const dLat = (lat2 - lat1) * toRadians;
  const dLng = (lng2 - lng1) * toRadians;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * toRadians) * Math.cos(lat2 * toRadians) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(a));
}

/**
 * Whether a number is written with 6 decimals. A file written by a program drops a last 0 (41.378120 is
 * saved as 41.37812), so 5 decimals are accepted too; fewer are too rough, more are more than the rule.
 */
function hasRightDecimals(value: number): boolean {
  const text = String(value);
  const point = text.indexOf(".");
  const decimals = point === -1 ? 0 : text.length - point - 1;
  // prettier-ignore
  return (decimals >= DECIMALS - 1) && (decimals <= DECIMALS);
}

/** One kept answer as a Found; undefined when it is not one, so the site is asked again. */
function keptAnswer(value: unknown): Found | undefined {
  if (value === null) return null;
  if (typeof value !== "object") return undefined;
  const lat: unknown = Reflect.get(value, "lat");
  const lng: unknown = Reflect.get(value, "lng");
  const name: unknown = Reflect.get(value, "name");
  // prettier-ignore
  const isPlace = (typeof lat === "number") && (typeof lng === "number") && (typeof name === "string");
  return isPlace ? { lat, lng, name } : undefined;
}

/** Reads the answers already received; an empty set when there are none yet. */
function readCache(): Map<string, Found> {
  const cache = new Map<string, Found>();
  if (!existsSync(CACHE)) return cache;
  const saved: unknown = JSON.parse(readFileSync(CACHE, "utf8"));
  if (typeof saved !== "object") return cache;
  for (const [key, value] of Object.entries(saved ?? {})) {
    const found = keptAnswer(value);
    if (found !== undefined) cache.set(key, found);
  }
  return cache;
}

/** Keeps the answers for the next run. */
function writeCache(cache: Map<string, Found>): void {
  mkdirSync(dirname(CACHE), { recursive: true });
  writeFileSync(CACHE, `${JSON.stringify(Object.fromEntries(cache), null, 2)}\n`);
}

/** Reads Nominatim's answer: the first place found, or null. Anything else is a clear error. */
function firstPlace(answer: unknown): Found {
  if (!Array.isArray(answer)) throw new Error("the search service did not answer with a list");
  const first: unknown = answer[0];
  // prettier-ignore
  if ((typeof first !== "object") || (first === null)) return null;
  const lat = Number(Reflect.get(first, "lat"));
  const lng = Number(Reflect.get(first, "lon"));
  const name = String(Reflect.get(first, "display_name") ?? "");
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) throw new Error("the search service gave no position");
  return { lat, lng, name };
}

/** Asks Nominatim for one site, in the trip's city and country, and waits before the next request. */
async function search(site: Site, trip: Trip): Promise<Found> {
  const address = new URL(searchUrl());
  const city = trip.place.city ?? "";
  address.searchParams.set("q", city === "" ? site.name : `${site.name}, ${city}`);
  address.searchParams.set("countrycodes", trip.place.country.toLowerCase());
  address.searchParams.set("format", "jsonv2");
  address.searchParams.set("limit", "1");
  const response = await fetch(address, { headers: { "User-Agent": USER_AGENT } });
  if (!response.ok) throw new Error(`the search service answered ${response.status}`);
  const found = firstPlace(await response.json());
  await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
  return found;
}

/** What is wrong with one site's position, or "" when nothing is. */
function siteProblem(site: Site, found: Found): string {
  const decimals = hasRightDecimals(site.lat) && hasRightDecimals(site.lng) ? "" : `, not ${DECIMALS} decimals`;
  if (found === null) return `not found in OpenStreetMap${decimals}`;
  const distance = Math.round(distanceM(site.lat, site.lng, found.lat, found.lng));
  if (distance > MAX_DISTANCE_M) return `${distance} m from ${found.name} (${found.lat}, ${found.lng})${decimals}`;
  return decimals.replace(/^, /, "");
}

/** Reads and checks the trip, so only a trip the app accepts is looked up. */
function readTrip(path: string | undefined): Trip {
  const usage = "Usage: node tools/check-coordinates.ts <trip file>";
  // prettier-ignore
  if ((path === undefined) || !existsSync(path)) throw new Error(usage);
  const result = checkTrip(readFileSync(path, "utf8"), "public");
  if (result.trip === null) throw new Error(`${path} is not a public trip the app accepts; run it through the checker`);
  return result.trip;
}

/** Looks up every site, then prints every problem in one list. Gives the exit code. */
async function main(path: string | undefined): Promise<number> {
  const trip = readTrip(path);
  const cache = readCache();
  const problems: string[] = [];
  for (const site of trip.sites) {
    const key = `${trip.place.country} ${trip.place.city ?? ""} ${site.name}`;
    let found = cache.get(key);
    if (found === undefined) {
      found = await search(site, trip);
      cache.set(key, found);
      writeCache(cache); // after each answer, so a stopped run keeps what it learned
    }
    const problem = siteProblem(site, found);
    if (problem !== "") problems.push(`${site.id} (${site.name}): ${problem}`);
  }
  console.log(`${trip.sites.length} sites, ${problems.length} to check:`);
  // Control characters in a name or an answer become "?", so they cannot change the terminal or GitHub's log.
  for (const problem of problems) console.log(`  ${problem.replace(/[\u0000-\u001f\u007f-\u009f]/g, "?")}`);
  return problems.length === 0 ? 0 : 1;
}

main(process.argv[2]).then(
  (code) => (process.exitCode = code),
  (error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  },
);
