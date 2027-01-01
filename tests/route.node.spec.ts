// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Tests of the walking routes (src/route.ts; DESIGN.md sections 7 and 14.1; plan PR 22), in Node with no page:
// the check of the routing server's answer, with good, wrong, and harmful answers; the walk's text; and the
// one-request-a-second rule. Fake answers only: no test asks the real server.
import { test, expect } from "playwright/test";
import { WalkAsker, walkOf, walkText, type Walk } from "../src/route.ts";

/** A good answer, as the server gives it: one route of 450 m and 6 minutes, with a line of three positions. */
function goodAnswer(): Record<string, unknown> {
  const coordinates = [
    [2.15, 41.39],
    [2.151, 41.391],
    [2.152, 41.392],
  ];
  return { code: "Ok", routes: [{ distance: 450, duration: 360, geometry: { type: "LineString", coordinates } }] };
}

/** The good answer with one field of its route replaced. */
function withRoute(field: string, value: unknown): Record<string, unknown> {
  const answer = goodAnswer();
  const routes: unknown = answer["routes"];
  if (!Array.isArray(routes)) throw new Error("the good answer has no routes");
  routes[0] = { ...routes[0], [field]: value };
  return answer;
}

/**
 * What: A good answer becomes a walk: its meters, its seconds, and its line as lat and lng.
 * How: Give walkOf the good answer; expect 450 m, 360 s, and the first position turned from [lng, lat].
 * Interface: route.walkOf
 */
test("a good answer becomes a walk", () => {
  const walk = walkOf(goodAnswer());
  expect(walk?.meters).toBe(450);
  expect(walk?.seconds).toBe(360);
  expect(walk?.line).toHaveLength(3);
  expect(walk?.line[0]).toEqual({ lat: 41.39, lng: 2.15 });
});

/**
 * What: Any answer that is not a good route gives no walk, never a crash.
 * How: Give walkOf nothing, wrong types, an error code, no routes, and wrong numbers; expect null each time.
 * Interface: route.walkOf
 * Threat: A broken or changed server, or a hostile network, sends a wrong answer.
 * Hazard: A wrong line or number on the map, or the app stopping.
 */
test("a wrong answer gives no walk", () => {
  const wrong: unknown[] = [
    undefined,
    null,
    "",
    "Ok",
    42,
    [],
    {},
    { code: "NoRoute", routes: [] },
    { code: "Ok" },
    { code: "Ok", routes: "a route" },
    { code: "Ok", routes: [] },
    { code: "Ok", routes: [null] },
    withRoute("distance", -1),
    withRoute("distance", Number.NaN),
    withRoute("distance", Infinity),
    withRoute("distance", "450"),
    withRoute("duration", undefined),
    withRoute("geometry", null),
    withRoute("geometry", { coordinates: "2.15,41.39" }),
    withRoute("geometry", { coordinates: [[2.15, 41.39]] }),
  ];
  for (const answer of wrong) expect(walkOf(answer), JSON.stringify(answer)).toBeNull();
});

/**
 * What: A line with any wrong position, or far too many, gives no walk.
 * How: Lines with a position off the Earth, a text, a missing number, and 20 001 positions; expect null.
 * Interface: route.walkOf
 * Threat: A huge or harmful answer. Hazard: the phone's memory filled, or text where a number belongs.
 */
test("a wrong or huge line gives no walk", () => {
  const lines: unknown[] = [
    [
      [2.15, 41.39],
      [2.15, 91],
    ],
    [
      [2.15, 41.39],
      [181, 41.39],
    ],
    [
      [2.15, 41.39],
      ["<img src=x onerror=alert(1)>", 41.39],
    ],
    [[2.15, 41.39], [2.15]],
    [[2.15, 41.39], null],
    Array.from({ length: 20001 }, () => [2.15, 41.39]),
  ];
  for (const coordinates of lines) {
    expect(walkOf(withRoute("geometry", { coordinates }))).toBeNull();
  }
});

/**
 * What: The walk is written short, in meters or kilometers, and minutes or hours.
 * How: Walks of 448 m and 6 min, 30 s, 2,340 m and 65 min; expect "450 m · 6 min walk", "1 min", "2.3 km · 1 h 5 min".
 * Interface: route.walkText
 */
test("the walk is written short", () => {
  const walk = (meters: number, seconds: number): Walk => ({ meters, seconds, line: [] });
  expect(walkText(walk(448, 360))).toBe("450 m · 6 min walk");
  expect(walkText(walk(20, 10))).toBe("20 m · 1 min walk");
  expect(walkText(walk(2340, 3900))).toBe("2.3 km · 1 h 5 min walk");
});

/**
 * What: At most one request a second; a waiting request is dropped for a newer one; the same walk is asked once.
 * How: Ask A, then B and C at once; expect A sent at once, B dropped, C sent about a second after A. Ask A
 *      again; expect nothing sent.
 * Interface: route.WalkAsker.ask → the fetch function
 * Specifics: A fake fetch that records when each address was asked.
 */
test("one request a second, the newest first, each walk once", async () => {
  const sent: { address: string; at: number }[] = [];
  const asker = new WalkAsker(async (address) => {
    sent.push({ address, at: Date.now() });
    return goodAnswer();
  });
  const from = { lat: 41.38, lng: 2.14 };
  const first = await asker.ask(from, { lat: 41.39, lng: 2.15 });
  const dropped = asker.ask(from, { lat: 41.4, lng: 2.16 });
  const last = asker.ask(from, { lat: 41.41, lng: 2.17 });
  expect(await dropped).toBeNull();
  expect(await last).not.toBeNull();
  expect(first).not.toBeNull();
  expect(sent).toHaveLength(2);
  expect((sent[1]?.at ?? 0) - (sent[0]?.at ?? 0)).toBeGreaterThanOrEqual(950);
  expect(sent[0]?.address).toContain("/routed-foot/route/v1/foot/2.14,41.38;2.15,41.39?");
  await asker.ask(from, { lat: 41.39, lng: 2.15 });
  expect(sent).toHaveLength(2);
});
