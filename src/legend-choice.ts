// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// The legend chosen for the kept trip, and the groups hidden in it, kept on the phone so the trip opens
// again the same way (plan PR 11; docs/GUI.md, screen 1). Apart from trip-store.ts, which needs the build
// for the app's version, so the Node tests run it directly. Nothing here leaves the phone (DESIGN.md 14.2).

/** The legend the user chose for the kept trip, and the groups they hid (docs/GUI.md, screen 1). */
const LEGEND_KEY = "trip-map.legend-choice";

/**
 * The most hidden ids read back. A legend has at most 50 groups (the schema) plus "Other", so a real list
 * is far shorter; a longer one was planted, and searching it for every group would freeze the start-up.
 */
const MAX_HIDDEN_IDS = 1000;

/** What the legend remembers between visits: for which trip, which legend, and the hidden groups' ids. */
export type LegendChoice = { tripId: string; legendId: string; hidden: string[] };

/**
 * Keeps the legend choice. A failure is not told to the user: the choice is a comfort, and the trip
 * itself is still kept.
 */
export function saveLegendChoice(storage: Storage | null, choice: LegendChoice): void {
  if (storage === null) return;
  try {
    storage.setItem(LEGEND_KEY, JSON.stringify(choice));
  } catch {
    // the browser refused (storage full or blocked): the next visit simply shows every group
  }
}

/**
 * The kept legend choice, or null when there is none or it is not in the expected shape. It is checked
 * field by field: every Pages site of the organization can write here (DESIGN.md section 14.2).
 */
export function loadLegendChoice(storage: Storage | null): LegendChoice | null {
  if (storage === null) return null;
  let saved: unknown;
  try {
    saved = JSON.parse(storage.getItem(LEGEND_KEY) ?? "null");
  } catch {
    return null; // the browser refused to read, or the text is not JSON
  }
  // prettier-ignore
  if ((typeof saved !== "object") || (saved === null)) return null;
  const fields = new Map<string, unknown>(Object.entries(saved));
  const tripId = fields.get("tripId");
  const legendId = fields.get("legendId");
  const hidden = fields.get("hidden");
  // prettier-ignore
  const hasIds = (typeof tripId === "string") && (typeof legendId === "string");
  if (!hasIds || !Array.isArray(hidden)) return null;
  if (hidden.length > MAX_HIDDEN_IDS) return null; // planted (see MAX_HIDDEN_IDS)
  const hiddenIds = hidden.filter((id): id is string => typeof id === "string"); // anything else is dropped
  return { tripId, legendId, hidden: hiddenIds };
}
