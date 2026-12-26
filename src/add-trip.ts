// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// "Add local trip" (DESIGN.md sections 3.1 and 10.2, plan PR 28): the user picks a trip file with
// the phone's own file picker, the checker reads it, and the app either opens the trip or shows
// the report. The browser gives the app only the one file the user picked, nothing else on the phone.
// "Download a trip" (src/download-trip.ts) hands its file to checkText, the same way, and the trip kept on
// the phone goes through checkKept after an update, so a new rule's question is never skipped (plan PR 34).

import { MAX_FILE_SIZE, TOO_LARGE, type CheckResult, type Problem } from "./format/check-trip.ts";
import type { Trip } from "./format/trip.ts";

/** The heading of each level in the report. */
const LEVEL_WORDS = { error: "Must fix", ask: "Please check", note: "Note" };

/** What the user sees while the checker works, and when it gave no answer (DESIGN.md section 10.2). */
const CHECKING = "Checking the trip…";
const NOT_CHECKED = "This file could not be checked: it may be broken. Try another file.";

/** Where a site's link is, in a problem's "where": "/sites/3/url" names site 3. */
const SITE_LINK = /^\/sites\/(\d+)\/url$/;

/** What the check of the kept trip led to at start-up: opened, a report shown, or neither. */
export type KeptOutcome = "opened" | "report" | "none";

/** The first line of the text the user can paste back to the AI that wrote the trip. */
const FIX_REQUEST = "Please fix these problems in the trip file, then give me the whole file again:";

/** The page's elements "Add local trip" needs, and what to do with an accepted trip; given by main.ts. */
export type AddTripParts = {
  /** The hidden file input that opens the phone's file picker. */
  fileInput: HTMLInputElement;
  /** Opens the report's view in the tray, and goes one step back from it (src/tray.ts). */
  openReport: () => void;
  closeReport: () => void;
  reportTitle: HTMLElement;
  reportList: HTMLUListElement;
  /** "Remove the link": opens the trip without the links in question (DESIGN.md section 14.3.2, part 4). */
  removeButton: HTMLButtonElement;
  openButton: HTMLButtonElement;
  copyButton: HTMLButtonElement;
  closeButton: HTMLButtonElement;
  /** Checks a trip's text as the user's own trip; null when no answer came (src/check-in-background.ts). */
  check: (text: string) => Promise<CheckResult | null>;
  /** Shows a short message to the user, and hides it. */
  showMessage: (text: string) => void;
  hideMessage: () => void;
  /** Called with a trip the user accepted, and its file's text. */
  onTrip: (trip: Trip, text: string) => void;
};

/**
 * "Add local trip" (opened from "Add trip", src/trips-view.ts), and the report of a file's problems. Methods the browser calls
 * back (the on... fields) are arrow functions, so they keep "this".
 */
export class AddTrip {
  /**
   * A trip waiting for the user's choice, with its text, and the sites whose links are in question;
   * null when none waits. linkSites is empty when a question is about something other than a link.
   */
  private waiting: { trip: Trip; text: string; linkSites: number[] } | null = null;

  /** The last report's problems, for "Copy for the AI". */
  private problems: Problem[] = [];

  constructor(private readonly parts: AddTripParts) {
    parts.fileInput.addEventListener("change", this.onFilePicked);
    parts.removeButton.addEventListener("click", this.onRemoveLinks);
    parts.openButton.addEventListener("click", this.onOpenAnyway);
    parts.copyButton.addEventListener("click", this.onCopy);
    parts.closeButton.addEventListener("click", this.onClose);
  }

  /** Opens the phone's file picker. */
  pickFile = (): void => {
    this.parts.fileInput.click();
  };

  private onFilePicked = async (): Promise<void> => {
    const file = this.parts.fileInput.files?.[0];
    this.parts.fileInput.value = ""; // so picking the same file again, after fixing it, is noticed
    if (file === undefined) return; // the user closed the picker without choosing
    // A file too large is refused before it is read, so it cannot fill the phone's memory.
    if (file.size > MAX_FILE_SIZE) {
      this.decide(null, "", [TOO_LARGE]);
      return;
    }
    await this.checkText(await file.text());
  };

  /** Checks a trip's text, then opens it or shows the report. */
  async checkText(text: string): Promise<void> {
    // A pasted text too large is refused here, as a file is before it is read, so it never reaches the checker
    if (text.length > MAX_FILE_SIZE) {
      this.decide(null, "", [TOO_LARGE]);
      return;
    }
    this.parts.showMessage(CHECKING);
    const result = await this.parts.check(text);
    this.parts.hideMessage();
    if (result === null) {
      this.parts.showMessage(NOT_CHECKED);
      return;
    }
    this.decide(result.trip, text, result.problems);
  }

  /**
   * The full check of the trip kept on the phone, at a start-up that does not trust it: after an update, when
   * no version was kept, or when its text is not JSON (DESIGN.md section 10.2). It opens at once unless a
   * question or an error stops it, and then the same report asks the user. Its notes were seen when it was
   * added, so they are not shown again. Nothing is deleted: Close keeps the trip, and the next start asks again.
   */
  async checkKept(text: string): Promise<KeptOutcome> {
    const result = await this.parts.check(text);
    if (result === null) return "none"; // no answer from the checker: as with no trip
    const stopping: Problem[] = [];
    for (const problem of result.problems) {
      if (problem.level !== "note") stopping.push(problem);
    }
    this.decide(result.trip, text, stopping);
    if (stopping.length > 0) return "report";
    if (result.trip === null) return "none";
    return "opened";
  }

  /** Opens the trip when nothing stops it; otherwise shows the report, with "Open anyway" for questions only. */
  private decide(trip: Trip | null, text: string, problems: Problem[]): void {
    const hasQuestion = problems.some((problem) => problem.level === "ask");
    // prettier-ignore
    if ((trip !== null) && !hasQuestion) this.parts.onTrip(trip, text);
    if (problems.length === 0) return;
    // prettier-ignore
    this.waiting = (trip !== null) && hasQuestion ? { trip, text, linkSites: linkSitesOnly(problems) } : null;
    this.showReport(trip, problems);
  }

  /** Fills the report: its heading, then each problem as plain text (DESIGN.md section 14.3). */
  private showReport(trip: Trip | null, problems: Problem[]): void {
    this.problems = problems;
    let title = "The trip is open. A few notes:";
    if (trip === null) title = "This trip cannot be opened yet:";
    if (this.waiting !== null) title = "Please check these before the trip opens:";
    this.parts.reportTitle.textContent = title;
    const items: HTMLLIElement[] = [];
    for (const problem of problems) {
      const item = document.createElement("li");
      item.dataset["level"] = problem.level;
      const level = document.createElement("strong");
      level.textContent = `${LEVEL_WORDS[problem.level]}: `;
      item.append(level, problem.message);
      items.push(item);
    }
    this.parts.reportList.replaceChildren(...items);
    this.parts.openButton.hidden = this.waiting === null;
    // prettier-ignore
    this.parts.removeButton.hidden = (this.waiting === null) || (this.waiting.linkSites.length === 0);
    this.parts.copyButton.hidden = trip !== null;
    this.parts.openReport();
  }

  /** Opens the trip without the links in question, and keeps that cleaned trip on the phone. */
  private onRemoveLinks = (): void => {
    if (this.waiting === null) return;
    const trip = structuredClone(this.waiting.trip); // the checked trip stays as it was until the user chose
    for (const index of this.waiting.linkSites) delete trip.sites[index]?.url;
    this.parts.onTrip(trip, JSON.stringify(trip, null, 2));
    this.onClose();
  };

  private onOpenAnyway = (): void => {
    if (this.waiting !== null) this.parts.onTrip(this.waiting.trip, this.waiting.text);
    this.onClose();
  };

  /** Copies the report as a request to the AI that wrote the trip (DESIGN.md section 10.2). */
  private onCopy = (): void => {
    const lines = [FIX_REQUEST];
    for (const problem of this.problems) lines.push(`- ${problem.message} (${problem.rule}, at "${problem.where}")`);
    navigator.clipboard.writeText(lines.join("\n")).catch(() => {
      // Copying refused (an old browser, or no permission): the report stays on screen to read.
    });
  };

  private onClose = (): void => {
    this.waiting = null;
    this.parts.closeReport();
  };
}

/**
 * The sites whose links the questions are about, when every question is about a site's link; otherwise
 * none, since removing the links would not answer the others (a door code, for example).
 */
export function linkSitesOnly(problems: Problem[]): number[] {
  const sites: number[] = [];
  for (const problem of problems) {
    if (problem.level !== "ask") continue;
    const match = SITE_LINK.exec(problem.where);
    if (match === null) return [];
    sites.push(Number(match[1]));
  }
  return sites;
}
