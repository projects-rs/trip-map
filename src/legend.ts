// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// The legend (docs/GUI.md, screens 1 and 6; DESIGN.md section 5.1): the chips in the tray and the
// Legend view. It keeps which legend is active and which of its groups are hidden, and tells the
// pins after every change. A site in no group of the active legend is under the "Other" group. The
// choice is kept on the phone, so the trip opens again with the same legend and hidden groups.

import type { Legend, Trip } from "./format/trip.ts";
import { OTHER_COLOR, OTHER_ID, entryColor } from "./pin-slices.ts";
import { loadLegendChoice, saveLegendChoice } from "./legend-choice.ts";

/** How long a finger stays on a chip before it counts as a long press (UI-04), in milliseconds. */
const LONG_PRESS_MS = 500;

/** The elements of the chips and the Legend view (index.html), and who to tell after a change. */
export type LegendParts = {
  chips: HTMLElement;
  names: HTMLElement;
  entries: HTMLUListElement;
  showAllButton: HTMLButtonElement;
  hideAllButton: HTMLButtonElement;
  /** Its data-chips tells the CSS that the closed tray shows the chips row. */
  body: HTMLElement;
  /** Where the choice is kept between visits; null when the browser gives no storage. */
  storage: Storage | null;
  onChange: (legend: Legend | undefined, hidden: ReadonlySet<string>) => void;
};

/** One group as the chips and the list show it: an entry of the legend, or "Other". */
type Group = { id: string; name: string; color: string; count: number };

/** A group's chip and its switch in the Legend view, kept so a change only updates them. */
type GroupControls = { id: string; chip: HTMLButtonElement; toggle: HTMLInputElement };

/**
 * The groups of a legend, in its order, with how many sites each holds, then "Other" for the trip's
 * sites in none of them, when there are any.
 */
function legendGroups(trip: Trip, legend: Legend | undefined): Group[] {
  const groups: Group[] = [];
  const grouped = new Set<string>();
  const entries = legend?.entries ?? [];
  for (const entry of entries) {
    const sites = new Set(entry.sites); // a site listed twice counts once
    groups.push({ id: entry.id, name: entry.name, color: entryColor(entry.color), count: sites.size });
    for (const siteId of sites) grouped.add(siteId);
  }
  let others = 0;
  for (const site of trip.sites) {
    if (!grouped.has(site.id)) others++;
  }
  if (others > 0) groups.push({ id: OTHER_ID, name: "Other", color: OTHER_COLOR, count: others });
  return groups;
}

/** A group's color dot, as an element whose style is set from a checked color, never from text. */
function colorDot(color: string): HTMLSpanElement {
  const dot = document.createElement("span");
  dot.className = "legend-dot";
  dot.style.background = color;
  return dot;
}

/** A span with plain text, never HTML (DESIGN.md section 14.3): names come from the trip. */
function textSpan(className: string, text: string): HTMLSpanElement {
  const span = document.createElement("span");
  span.className = className;
  span.textContent = text;
  return span;
}

/** The active legend and its hidden groups, shown as chips and as the Legend view's list. */
export class LegendFilter {
  private trip: Trip | undefined;
  private legend: Legend | undefined;
  /** The ids of the hidden groups; OTHER_ID for "Other". */
  private readonly hidden = new Set<string>();
  private controls: GroupControls[] = [];
  private pressTimer: number | undefined;
  /** True after a long press, so the click that follows the finger's lift does not toggle the chip. */
  private wasLongPress = false;

  constructor(private readonly parts: LegendParts) {
    parts.showAllButton.addEventListener("click", this.showAll);
    parts.hideAllButton.addEventListener("click", this.hideAll);
  }

  /**
   * A trip opened: the legend and hidden groups kept for this trip come back; otherwise, or when that
   * legend is gone, the first legend becomes active with every group shown.
   */
  load(trip: Trip): void {
    this.trip = trip;
    const buttons: HTMLButtonElement[] = [];
    for (const legend of trip.legends) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = legend.name;
      button.addEventListener("click", () => this.choose(legend, []));
      buttons.push(button);
    }
    this.parts.names.replaceChildren(...buttons);
    // The choice kept on the phone counts only for the trip it was made for
    const kept = loadLegendChoice(this.parts.storage);
    // prettier-ignore
    const isSameTrip = (kept !== null) && (kept.tripId === trip.id);
    if (!isSameTrip) {
      this.choose(trip.legends[0], []);
      return;
    }
    const keptLegend = trip.legends.find((legend) => legend.id === kept.legendId);
    if (keptLegend === undefined) this.choose(trip.legends[0], []);
    else this.choose(keptLegend, kept.hidden);
  }

  /**
   * Makes a legend active (UI-02): its groups replace the chips and the list, all shown except the kept
   * hidden ids that are still groups of it.
   */
  private choose(legend: Legend | undefined, keptHidden: readonly string[]): void {
    if (this.trip === undefined) return;
    this.legend = legend;
    this.hidden.clear();
    const legends = this.trip.legends;
    const buttons = this.parts.names.children;
    for (let i = 0; i < buttons.length; i++) {
      buttons[i]?.setAttribute("aria-pressed", String(legends[i] === legend));
    }
    this.controls = [];
    const chips: HTMLButtonElement[] = [];
    const rows: HTMLLIElement[] = [];
    for (const group of legendGroups(this.trip, legend)) {
      const chip = this.makeChip(group);
      const row = this.makeRow(group);
      chips.push(chip);
      rows.push(row.item);
      this.controls.push({ id: group.id, chip, toggle: row.toggle });
    }
    for (const control of this.controls) {
      if (keptHidden.includes(control.id)) this.hidden.add(control.id);
    }
    this.parts.chips.replaceChildren(...chips);
    this.parts.entries.replaceChildren(...rows);
    if (chips.length > 0) this.parts.body.dataset["chips"] = "shown";
    else delete this.parts.body.dataset["chips"];
    this.update();
  }

  /** A chip (UI-03, UI-04): its color, name, and number of sites; a tap toggles it, a long press shows only it. */
  private makeChip(group: Group): HTMLButtonElement {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "chip";
    chip.append(colorDot(group.color), textSpan("chip-name", group.name), textSpan("chip-count", String(group.count)));
    chip.addEventListener("click", () => {
      if (this.wasLongPress) this.wasLongPress = false;
      else this.toggle(group.id);
    });
    chip.addEventListener("pointerdown", () => {
      this.wasLongPress = false;
      clearTimeout(this.pressTimer);
      this.pressTimer = setTimeout(() => this.showOnly(group.id), LONG_PRESS_MS);
    });
    chip.addEventListener("pointerup", this.endPress);
    chip.addEventListener("pointercancel", this.endPress); // the finger scrolled the row instead
    chip.addEventListener("pointerleave", this.endPress);
    chip.addEventListener("contextmenu", (event) => event.preventDefault()); // no menu on a long press
    return chip;
  }

  /** A row of the Legend view's list (UI-18): a switch, the color, the name, and "12 sites". */
  private makeRow(group: Group): { item: HTMLLIElement; toggle: HTMLInputElement } {
    const toggle = document.createElement("input");
    toggle.type = "checkbox";
    toggle.setAttribute("role", "switch");
    toggle.addEventListener("change", () => this.toggle(group.id));
    const label = document.createElement("label");
    label.className = "legend-entry";
    const count = group.count === 1 ? "1 site" : `${group.count} sites`;
    label.append(toggle, colorDot(group.color), textSpan("entry-name", group.name), textSpan("entry-count", count));
    const item = document.createElement("li");
    item.append(label);
    return { item, toggle };
  }

  /** The finger left the chip before the long press: nothing more to wait for. */
  private endPress = (): void => {
    clearTimeout(this.pressTimer);
  };

  /** A legend label on the site card (UI-26): makes its legend active, with only that entry shown. */
  showEntry = (legend: Legend, entryId: string): void => {
    if (this.trip === undefined) return;
    const others: string[] = [];
    for (const group of legendGroups(this.trip, legend)) {
      if (group.id !== entryId) others.push(group.id);
    }
    this.choose(legend, others);
  };

  /** Shows or hides one group (UI-03, UI-18). */
  private toggle(id: string): void {
    if (this.hidden.has(id)) this.hidden.delete(id);
    else this.hidden.add(id);
    this.update();
  }

  /** A long press (UI-04): shows only this group; when it is already the only one shown, shows all again. */
  private showOnly(id: string): void {
    this.wasLongPress = true;
    // prettier-ignore
    const isAlone = !this.hidden.has(id) && (this.hidden.size === this.controls.length - 1);
    this.hidden.clear();
    if (!isAlone) {
      for (const control of this.controls) {
        if (control.id !== id) this.hidden.add(control.id);
      }
    }
    this.update();
  }

  /** Show all (UI-13). */
  private showAll = (): void => {
    this.hidden.clear();
    this.update();
  };

  /** Hide all (UI-13). */
  private hideAll = (): void => {
    for (const control of this.controls) this.hidden.add(control.id);
    this.update();
  };

  /** Marks every chip and switch as shown or hidden, keeps the choice on the phone, then tells the pins. */
  private update(): void {
    for (const control of this.controls) {
      const isShown = !this.hidden.has(control.id);
      control.chip.setAttribute("aria-pressed", String(isShown));
      control.toggle.checked = isShown;
    }
    const tripId = this.trip?.id ?? "";
    const legendId = this.legend?.id ?? "";
    saveLegendChoice(this.parts.storage, { tripId, legendId, hidden: [...this.hidden] });
    this.parts.onChange(this.legend, this.hidden);
  }
}
