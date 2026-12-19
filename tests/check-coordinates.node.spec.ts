// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Tests of tools/check-coordinates.ts (DESIGN.md sections 10.1 and 13.4). The tool asks OpenStreetMap's
// search service; here a fake service on this computer answers instead (GEOCODER_URL), so a test never
// reaches the real one. Each test runs the tool in a new temporary folder, where it keeps its answers, and
// deletes the folder. Fake trips only. In Node, with no page: run once, not once per phone.
import { test, expect } from "playwright/test";
import { spawn } from "node:child_process";
import { createServer, type Server } from "node:http";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

/** The script under test, found from the repository's root, where npm runs the tests. */
const SCRIPT = resolve("tools/check-coordinates.ts");

/** A made-up site: its id and name, and its position as the trip writes it. */
type FakeSite = { id: string; name: string; lat: number; lng: number; address?: string };

/** A made-up trip with these sites, in a made-up city. */
function tripWith(sites: FakeSite[]): string {
  const withIcons = sites.map((site) => ({ ...site, icon: "museum" }));
  const place = { country: "ES", city: "Testville", timezone: "Europe/Madrid" };
  const credit = { copyright: "© 2026 The Trip Map authors", license: "CC-BY-4.0" };
  const trip = { formatVersion: "3.0", iconSetVersion: "1.0", revision: 1, id: "t", title: "T", place, ...credit };
  return JSON.stringify({ ...trip, sites: withIcons, legends: [] });
}

/** Starts a fake search service: each question's site name gets this answer body; gives it and its address. */
async function fakeService(answers: Record<string, string>): Promise<{ server: Server; url: string; asked: string[] }> {
  const asked: string[] = [];
  const server = createServer((request, response) => {
    const question = new URL(request.url ?? "/", "http://127.0.0.1").searchParams.get("q") ?? "";
    asked.push(question);
    const name = question.split(",")[0] ?? "";
    response.end(answers[name] ?? "[]");
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const address = server.address();
  const port = typeof address === "object" && address !== null ? address.port : 0;
  return { server, url: `http://127.0.0.1:${port}/search`, asked };
}

/** Runs the tool on a trip, in a folder that keeps its answers between runs; gives its exit code and output. */
function runTool(folder: string, tripText: string, url: string): Promise<{ code: number | null; output: string }> {
  const file = join(folder, "trip.json");
  writeFileSync(file, tripText);
  const child = spawn(process.execPath, [SCRIPT, file], { cwd: folder, env: { ...process.env, GEOCODER_URL: url } });
  let output = "";
  child.stdout.on("data", (chunk: Buffer) => (output += chunk.toString()));
  child.stderr.on("data", (chunk: Buffer) => (output += chunk.toString()));
  return new Promise((done) => child.on("close", (code) => done({ code, output })));
}

/** A search answer with one place at this position. */
function place(lat: number, lng: number): string {
  return JSON.stringify([{ lat: String(lat), lon: String(lng), display_name: "Somewhere, Testville" }]);
}

/**
 * What: Sites near what OpenStreetMap finds pass; far, missing, and rough ones are listed; answers are kept.
 * How: Five sites: 10 m off with 6 decimals, 10 m off with 7, 200 m off, not found, and 3 decimals. Expect
 *      exit 1 and the three listed; run
 *      again and expect no new question to the service.
 * Interface: tools/check-coordinates.ts → the search service (fake), distanceM, hasEnoughDecimals, the cache
 * Specifics: A fake search service on this computer.
 */
test("far, missing, and rough positions are listed, and answers are kept", async () => {
  const sites = [
    { id: "near", name: "Near", lat: 41.390001, lng: 2.170001 },
    { id: "fine", name: "Fine", lat: 41.3900012, lng: 2.1700011 },
    { id: "far", name: "Far", lat: 41.390001, lng: 2.170001 },
    { id: "lost", name: "Lost", lat: 41.390001, lng: 2.170001 },
    { id: "rough", name: "Rough", lat: 41.391, lng: 2.171 },
  ];
  const service = await fakeService({
    Near: place(41.39009, 2.17),
    Fine: place(41.39009, 2.17),
    Far: place(41.3918, 2.17),
    Rough: place(41.391, 2.171),
  });
  const folder = mkdtempSync(join(tmpdir(), "trip-map-coordinates-"));
  try {
    const first = await runTool(folder, tripWith(sites), service.url);
    expect(first.code).toBe(1);
    expect(first.output).toContain("5 sites, 3 to check");
    expect(first.output).toMatch(/far \(Far\): 200 m from/);
    expect(first.output).toContain("lost (Lost): not found in OpenStreetMap");
    expect(first.output).toContain("rough (Rough): fewer than 5 decimals");
    expect(first.output).not.toContain("near (Near)");
    expect(first.output).not.toContain("fine (Fine)");
    expect(service.asked).toEqual([
      "Near, Testville",
      "Fine, Testville",
      "Far, Testville",
      "Lost, Testville",
      "Rough, Testville",
    ]);
    await runTool(folder, tripWith(sites), service.url);
    expect(service.asked).toHaveLength(5);
  } finally {
    service.server.close();
    rmSync(folder, { recursive: true, force: true });
  }
});

/** A search answer with one building at this position, with its house number. */
function house(lat: number, lng: number): string {
  const address = { house_number: "5", road: "Carrer Test" };
  return JSON.stringify([{ lat: String(lat), lon: String(lng), display_name: "5 Carrer Test", address }]);
}

/**
 * What: A site whose name is not found or too far is searched by its address, and passes only when that
 *       finds the exact building, never a street alone.
 * How: Three sites not found by name: one whose address finds its building 10 m away, one whose address
 *      finds only the street, and one with no address. Expect only the last two listed, and the address
 *      asked only for the sites that have one.
 * Interface: tools/check-coordinates.ts → problemOf, firstPlace (house number), the search service (fake)
 * Specifics: A fake search service on this computer.
 */
test("a site not found by name is found by its address, but only as a building", async () => {
  const sites = [
    { id: "moved", name: "Moved Bar", lat: 41.390001, lng: 2.170001, address: "Carrer Test 5" },
    { id: "street", name: "Street Bar", lat: 41.390001, lng: 2.170001, address: "Carrer Test" },
    { id: "bare", name: "Bare Bar", lat: 41.390001, lng: 2.170001 },
  ];
  const service = await fakeService({ "Carrer Test 5": house(41.39009, 2.17), "Carrer Test": place(41.39, 2.17) });
  const folder = mkdtempSync(join(tmpdir(), "trip-map-coordinates-"));
  try {
    const result = await runTool(folder, tripWith(sites), service.url);
    expect(result.code).toBe(1);
    expect(result.output).toContain("3 sites, 2 to check");
    expect(result.output).not.toContain("moved (Moved Bar)");
    expect(result.output).toContain("street (Street Bar): not found in OpenStreetMap; by its address: not found");
    expect(result.output).toContain("bare (Bare Bar): not found in OpenStreetMap");
    expect(service.asked).toContain("Carrer Test 5");
    expect(service.asked).toHaveLength(5);
  } finally {
    service.server.close();
    rmSync(folder, { recursive: true, force: true });
  }
});

/**
 * What: Wrong inputs and broken answers give a clear refusal, never a crash.
 * How: A file that is no trip, and a service answering with no list; expect exit 1 and a message.
 * Interface: tools/check-coordinates.ts → readTrip, firstPlace
 * Threat: a broken or hostile answer from the search service.
 * Hazard: a crash or a wrong "all fine" that lets a wrong position through.
 */
test("wrong inputs and broken answers are refused clearly", async () => {
  const service = await fakeService({ Odd: '{"not":"a list"}' });
  const folder = mkdtempSync(join(tmpdir(), "trip-map-coordinates-"));
  try {
    const noTrip = await runTool(folder, "[]", service.url);
    expect(noTrip.code).toBe(1);
    expect(noTrip.output).toContain("is not a public trip the app accepts");
    const odd = await runTool(
      folder,
      tripWith([{ id: "odd", name: "Odd", lat: 41.390001, lng: 2.170001 }]),
      service.url,
    );
    expect(odd.code).toBe(1);
    expect(odd.output).toContain("the search service did not answer with a list");
  } finally {
    service.server.close();
    rmSync(folder, { recursive: true, force: true });
  }
});
