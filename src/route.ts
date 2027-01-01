// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Walking routes from the FOSSGIS routing server (DESIGN.md sections 7 and 14.1; plan PR 22): asks for the walk
// from the user's position to a site, checks the answer before anything uses it, and writes it as
// "450 m · 6 min walk". The server's terms allow at most one request a second, so every request waits its turn.

/** The FOSSGIS routing server, also named in index.html's security policy and privacy notice (section 14.2). */
export const ROUTING_SERVER = "https://routing.openstreetmap.de";

/** Its walking profile's route service; the two positions follow, as "lng,lat;lng,lat". */
const FOOT_ROUTE = "/routed-foot/route/v1/foot/";

/** The whole route as a line of positions (GeoJSON), without the turn-by-turn steps, which come in plan PR 23. */
const ROUTE_OPTIONS = "?overview=full&geometries=geojson";

/** At most one request a second (the server's terms, DESIGN.md section 14.1), in milliseconds. */
const WAIT_BETWEEN_MS = 1000;

/** How long the app waits for an answer before it gives up, in milliseconds. */
const ANSWER_TIMEOUT_MS = 10000;

/** How many recent answers are kept, so opening the same card again asks nothing. */
const KEPT_ANSWERS = 20;

/** The most positions a route's line may have: far more than a day's walk, and a wall against a huge answer. */
const MAX_POINTS = 20000;

/** A position, in degrees. */
export type Point = { lat: number; lng: number };

/** A walking route: its length in meters, its time in seconds, and its line, from the start to the site. */
export type Walk = { meters: number; seconds: number; line: Point[] };

/** Says whether a value is a plain object, so its fields can be read. */
function isObject(value: unknown): value is Record<string, unknown> {
  // prettier-ignore
  return (typeof value === "object") && (value !== null) && !Array.isArray(value);
}

/** Says whether a value is a number of at least 0, and not NaN or Infinity. */
function isAmount(value: unknown): value is number {
  // prettier-ignore
  return (typeof value === "number") && Number.isFinite(value) && (value >= 0);
}

/** One position of the line, given by the server as [lng, lat]; null when it is not a real position. */
function pointOf(pair: unknown): Point | null {
  if (!Array.isArray(pair)) return null;
  const [lng, lat]: unknown[] = pair;
  // prettier-ignore
  if ((typeof lat !== "number") || (typeof lng !== "number")) return null;
  // prettier-ignore
  const isOnEarth = (Math.abs(lat) <= 90) && (Math.abs(lng) <= 180);
  return isOnEarth ? { lat, lng } : null;
}

/** The route's line, from its GeoJSON geometry; null when any position is wrong, or there are too many. */
function lineOf(geometry: unknown): Point[] | null {
  if (!isObject(geometry)) return null;
  const pairs = geometry["coordinates"];
  if (!Array.isArray(pairs)) return null;
  // prettier-ignore
  if ((pairs.length < 2) || (pairs.length > MAX_POINTS)) return null;
  const line: Point[] = [];
  for (const pair of pairs) {
    const point = pointOf(pair);
    if (point === null) return null;
    line.push(point);
  }
  return line;
}

/**
 * The walk in the server's answer, after checking every field it uses: outside data is never trusted
 * (DESIGN.md section 14.3). Null for any answer that is not a route: an error, a wrong shape, a wrong number.
 */
export function walkOf(answer: unknown): Walk | null {
  if (!isObject(answer)) return null;
  if (answer["code"] !== "Ok") return null;
  const routes = answer["routes"];
  if (!Array.isArray(routes)) return null;
  const route: unknown = routes[0];
  if (!isObject(route)) return null;
  const meters = route["distance"];
  const seconds = route["duration"];
  if (!isAmount(meters) || !isAmount(seconds)) return null;
  const line = lineOf(route["geometry"]);
  if (line === null) return null;
  return { meters, seconds, line };
}

/** The walk as the card and the panel write it: "450 m · 6 min walk", or "2.3 km · 1 h 5 min walk". */
export function walkText(walk: Walk): string {
  const distance =
    walk.meters < 1000 ? `${Math.round(walk.meters / 10) * 10} m` : `${(walk.meters / 1000).toFixed(1)} km`;
  const minutes = Math.max(1, Math.round(walk.seconds / 60));
  const hours = Math.floor(minutes / 60);
  const time = hours === 0 ? `${minutes} min` : `${hours} h ${minutes % 60} min`;
  return `${distance} · ${time} walk`;
}

/** Fetches the server's answer as JSON; null on any failure: no connection, a timeout, an error, not JSON. */
async function fetchAnswer(address: string): Promise<unknown> {
  try {
    const response = await fetch(address, { signal: AbortSignal.timeout(ANSWER_TIMEOUT_MS) });
    if (!response.ok) return null;
    const answer: unknown = await response.json();
    return answer;
  } catch {
    return null; // the reason does not matter: the card leaves the walk out, the panel says there is no route
  }
}

/** Waits the given time, in milliseconds. */
function pause(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Asks the routing server for walks, one request a second at most (DESIGN.md section 14.1). A request that
 * must wait is dropped when a newer one comes meanwhile, as when the user taps pin after pin: only the last
 * is sent. Recent answers are kept, with the user's position rounded to about 10 m, so the same walk is asked
 * once. A class: it keeps when it last asked, and its answers (AGENTS.md, "Structure", question 4).
 */
export class WalkAsker {
  private lastSentAt = -Infinity;
  /** Counts the requests, so a waiting one knows when a newer one replaced it. */
  private requestCount = 0;
  /** The recent answers, or the requests still on their way, by route; the oldest first. */
  private readonly kept = new Map<string, Promise<Walk | null>>();

  constructor(private readonly fetchJson: (address: string) => Promise<unknown> = fetchAnswer) {}

  /** The walk from one position to another; null when there is none, or a newer request replaced it. */
  ask = (from: Point, to: Point): Promise<Walk | null> => {
    const key = `${from.lat.toFixed(4)},${from.lng.toFixed(4)};${to.lat.toFixed(5)},${to.lng.toFixed(5)}`;
    const known = this.kept.get(key);
    if (known !== undefined) return known;
    const asking = this.send(from, to);
    this.kept.set(key, asking);
    if (this.kept.size > KEPT_ANSWERS) this.kept.delete(this.kept.keys().next().value ?? "");
    // A failed or dropped request is not kept, so the next tap asks again
    asking.then((walk) => {
      if (walk === null) this.kept.delete(key);
    });
    return asking;
  };

  /** Waits its turn, then asks the server, unless a newer request came while it waited. */
  private async send(from: Point, to: Point): Promise<Walk | null> {
    this.requestCount += 1;
    const number = this.requestCount;
    const wait = this.lastSentAt + WAIT_BETWEEN_MS - Date.now();
    if (wait > 0) await pause(wait);
    if (number !== this.requestCount) return null; // a newer request takes this one's turn
    this.lastSentAt = Date.now();
    const address = `${ROUTING_SERVER}${FOOT_ROUTE}${from.lng},${from.lat};${to.lng},${to.lat}${ROUTE_OPTIONS}`;
    return walkOf(await this.fetchJson(address));
  }
}
