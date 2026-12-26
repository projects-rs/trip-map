// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Tests of the legend choice kept on the phone (src/legend-choice.ts, plan PR 11), called directly in Node with
// a made-up storage: what is saved comes back, and anything else found there, too long included, is refused
// or cleaned.
import { test, expect } from "playwright/test";
import { loadLegendChoice, saveLegendChoice } from "../src/legend-choice.ts";

/** The name the app keeps the choice under; written here on purpose, to plant bad values. */
const LEGEND_KEY = "trip-map.legend-choice";

/** A made-up browser storage that keeps its values in memory; it can be told to refuse every call. */
class FakeStorage implements Storage {
  private readonly values = new Map<string, string>();
  constructor(private readonly refuses = false) {}
  get length(): number {
    return this.values.size;
  }
  clear(): void {
    this.values.clear();
  }
  getItem(key: string): string | null {
    if (this.refuses) throw new Error("storage blocked");
    return this.values.get(key) ?? null;
  }
  key(index: number): string | null {
    return [...this.values.keys()][index] ?? null;
  }
  removeItem(key: string): void {
    this.values.delete(key);
  }
  setItem(key: string, value: string): void {
    if (this.refuses) throw new Error("storage full");
    this.values.set(key, value);
  }
}

/**
 * What: A saved choice comes back exactly; with no storage, a blocked one, or nothing saved, there is none.
 * How: Save a choice and load it; load from null, from a storage that refuses, and from an empty one.
 * Interface: legend-choice.saveLegendChoice, loadLegendChoice
 */
test("a saved legend choice comes back; no storage means none", () => {
  const storage = new FakeStorage();
  const choice = { tripId: "legend-test", legendId: "day", hidden: ["day-2", "(other)"] };
  saveLegendChoice(storage, choice);
  expect(loadLegendChoice(storage)).toEqual(choice);
  expect(loadLegendChoice(null)).toBeNull();
  expect(loadLegendChoice(new FakeStorage())).toBeNull();
  const blocked = new FakeStorage(true);
  expect(() => saveLegendChoice(blocked, choice)).not.toThrow();
  expect(loadLegendChoice(blocked)).toBeNull();
});

/**
 * What: A value planted under the choice's name is refused unless it has the expected shape, and ids that
 *       are not text are dropped.
 * How: Plant text that is not JSON, a number, a list, an object missing a field, ids of the wrong type,
 *      and a list of hidden ids mixed with a number, an object, and null; expect null, or only the text ids.
 * Interface: legend-choice.loadLegendChoice
 * Threat: Another Pages site of the organization writes to the same storage (DESIGN.md section 14.2).
 * Hazard: A crafted value could break the start-up, or hide every pin of a trip.
 */
test("a planted or broken legend choice is refused or cleaned", () => {
  const planted = ["{not json", "42", "[]", '{"tripId":"t","legendId":"l"}', '{"tripId":1,"legendId":"l","hidden":[]}'];
  planted.push('{"tripId":"t","legendId":"l","hidden":"day-1"}', "null", '"text"');
  for (const value of planted) {
    const storage = new FakeStorage();
    storage.setItem(LEGEND_KEY, value);
    expect(loadLegendChoice(storage), value).toBeNull();
  }
  const mixed = new FakeStorage();
  mixed.setItem(LEGEND_KEY, '{"tripId":"t","legendId":"l","hidden":["a",1,{"x":2},null,"b"],"extra":true}');
  expect(loadLegendChoice(mixed)).toEqual({ tripId: "t", legendId: "l", hidden: ["a", "b"] });
});

/**
 * What: A planted list of hidden ids longer than any legend could need is refused, so it cannot freeze the
 *       app's start-up; a list of exactly the limit is still read.
 * How: Plant a choice whose hidden list has 1001 ids; expect null. Plant one with 1000; expect all 1000 back.
 * Interface: legend-choice.loadLegendChoice
 * Threat: Another Pages site of the organization writes a huge list to the shared storage (DESIGN.md 14.2;
 *         #44's security review).
 * Hazard: Each group searching a million ids would freeze the app for seconds every time it opens.
 */
test("a planted list of hidden ids that is too long is refused", () => {
  const ids = (count: number): string[] => {
    const list: string[] = [];
    for (let i = 0; i < count; i++) list.push(`g${i}`);
    return list;
  };
  const tooLong = new FakeStorage();
  tooLong.setItem(LEGEND_KEY, JSON.stringify({ tripId: "t", legendId: "l", hidden: ids(1001) }));
  expect(loadLegendChoice(tooLong)).toBeNull();
  const atLimit = new FakeStorage();
  atLimit.setItem(LEGEND_KEY, JSON.stringify({ tripId: "t", legendId: "l", hidden: ids(1000) }));
  expect(loadLegendChoice(atLimit)?.hidden).toHaveLength(1000);
});
