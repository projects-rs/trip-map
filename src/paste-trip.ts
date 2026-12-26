// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// "Paste trip" (DESIGN.md sections 3.1 and 3.4, docs/GUI.md screen 3, plan PR 35): the user pastes a trip's
// text, from a message, a note, or an AI chat, into a box with the phone's own Paste, then taps "Open the
// trip". The app never reads the clipboard itself (DESIGN.md section 14.3.1, L5). The text goes through the
// same check as a file (src/add-trip.ts), so a pasted trip is checked and kept like any other.

/** The page's elements of the paste step, and what to do with the text; given by main.ts. */
export type PasteTripParts = {
  /** The box the user pastes into (UI-63). */
  box: HTMLTextAreaElement;
  /** "Open the trip" (UI-64): grey while the box is empty. */
  openButton: HTMLButtonElement;
  /** Opens the paste step as the next step of the tray (src/tray.ts). */
  showView: () => void;
  /** Checks a trip's text, then opens it or shows the report (AddTrip.checkText). */
  checkText: (text: string) => Promise<void>;
};

/** The paste step. Methods the browser calls back (the on... fields) are arrow functions, so they keep "this". */
export class PasteTrip {
  constructor(private readonly parts: PasteTripParts) {
    parts.box.addEventListener("input", this.onInput);
    parts.openButton.addEventListener("click", this.onOpen);
    this.onInput();
    // The box is emptied when its view is hidden (‹, Back, another button), so no trip text stays in the page
    const view = parts.box.closest(".view");
    if (view !== null) new MutationObserver(this.onViewChange).observe(view, { attributeFilter: ["hidden"] });
  }

  /** The paste view was shown or hidden: once hidden, its box is emptied. */
  private onViewChange = (): void => {
    const view = this.parts.box.closest(".view");
    // prettier-ignore
    const isHidden = (view instanceof HTMLElement) && view.hidden;
    if (!isHidden) return;
    this.parts.box.value = "";
    this.onInput();
  };

  /** "Paste trip" (UI-53): opens the paste step with an empty box. */
  open = (): void => {
    this.parts.box.value = "";
    this.onInput();
    this.parts.showView();
  };

  /** Keeps "Open the trip" grey while the box holds nothing but spaces. */
  private onInput = (): void => {
    this.parts.openButton.disabled = this.parts.box.value.trim() === "";
  };

  /**
   * Checks the pasted trip. The box is emptied first, so the trip's text does not stay on the screen; a trip
   * that cannot open is pasted again after it is fixed.
   */
  private onOpen = async (): Promise<void> => {
    const text = tripTextIn(this.parts.box.value);
    this.parts.box.value = "";
    this.onInput();
    await this.parts.checkText(text);
  };
}

/**
 * The trip inside a pasted text: from its first "{" to its last "}", so the words and ``` marks an AI chat
 * adds around a trip are left out. A text with no "{…}" is given back as it is, trimmed, so the checker
 * says clearly that it is not a trip.
 */
export function tripTextIn(pasted: string): string {
  const start = pasted.indexOf("{");
  const end = pasted.lastIndexOf("}");
  // prettier-ignore
  if ((start === -1) || (end < start)) return pasted.trim();
  return pasted.slice(start, end + 1);
}
