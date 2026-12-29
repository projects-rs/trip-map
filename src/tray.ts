// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// The tray (docs/GUI.md, section 2; plan PR 33): the frame every screen shares. A fixed row of five
// buttons at the bottom, and above it a sheet whose view changes with the pressed button, at three
// heights. Built once, in its final look: a button whose step is not built yet is grey and says
// "Coming soon" (docs/GUI.md, section 5). Each later step only adds its view.

/** The tray's three heights (docs/GUI.md, section 2): small shows only the handle and the legend's chips. */
export type TrayHeight = "small" | "half" | "full";

/** The heights, from low to high. */
const HEIGHTS: TrayHeight[] = ["small", "half", "full"];

/**
 * How far up the screen each height reaches, as a share of its height: half and full as in css/app.css;
 * small is about the handle above the button row there, which differs a little from phone to phone.
 */
const HEIGHT_SHARES: Record<TrayHeight, number> = { small: 0.12, half: 0.5, full: 0.88 };

/** What a tap on the handle does: the next height, and from the top back to small. */
const NEXT_HEIGHT: Record<TrayHeight, TrayHeight> = { small: "half", half: "full", full: "small" };

/** A finger that moves less than this, in pixels, taps the handle instead of dragging it. */
const TAP_DISTANCE_PX = 10;

/** What a grey button says (docs/GUI.md, section 5). */
const COMING_SOON = "Coming soon";

/** The view a closed tray opens when the handle is pulled up and no view was used yet (docs/GUI.md, section 5). */
const FIRST_VIEW = "trips";

/** The page's elements of the tray, and how to show a message; given by main.ts. */
export type TrayParts = {
  /** The sheet above the button row; its data-height is read by the CSS. */
  sheet: HTMLElement;
  handle: HTMLButtonElement;
  /** The legend's chips under the handle (src/legend.ts): shown in the closed tray, so a drag stops above them. */
  chips: HTMLElement;
  /** Every view inside the sheet, each named by its data-view. */
  views: HTMLElement[];
  /** The ‹ at the top of each view (UI-17). */
  backButtons: HTMLButtonElement[];
  /** The button row (UI-14, UI-15, UI-09, UI-16, UI-10); data-view names the view a built one opens. */
  mainButtons: HTMLButtonElement[];
  /** Gets data-tray, so the CSS keeps My location and the message line above the tray. */
  body: HTMLElement;
  showMessage: (text: string) => void;
};

/**
 * Says which height is closest to where the finger left the handle (docs/GUI.md, section 2).
 *
 * @param fingerY  The finger's last position, in pixels from the top of the screen.
 * @param screenHeight  The screen's height, in pixels.
 */
export function nearestHeight(fingerY: number, screenHeight: number): TrayHeight {
  const reach = (screenHeight - fingerY) / screenHeight;
  let nearest: TrayHeight = "small";
  for (const height of HEIGHTS) {
    const distance = Math.abs(HEIGHT_SHARES[height] - reach);
    const nearestDistance = Math.abs(HEIGHT_SHARES[nearest] - reach);
    if (distance < nearestDistance) nearest = height;
  }
  return nearest;
}

/**
 * The tray: which views are open (a stack of steps, the top one shown), and at which height. Methods the
 * browser calls back are arrow functions, so they keep "this".
 */
export class Tray {
  /** The open steps, first to last; the last one is shown. Empty when the tray is closed. */
  private steps: string[] = [];
  private height: TrayHeight = "small";
  /** The first view of the last opened steps, which the handle reopens (docs/GUI.md, section 5). */
  private lastView = FIRST_VIEW;
  /** Whether the browser's history holds our entry, which the phone's Back button removes. */
  private hasBackEntry = false;
  private dragStartY = 0;
  /** While a finger holds the handle: where it is now, and how far below the sheet's top it took hold. */
  private isDragging = false;
  private fingerY = 0;
  private grabOffset = 0;
  /** Whether a screen frame is already asked for, so a fast finger moves the sheet once per frame. */
  private isFramePending = false;

  constructor(private readonly parts: TrayParts) {
    parts.handle.addEventListener("pointerdown", this.onHandleDown);
    parts.handle.addEventListener("pointermove", this.onHandleMove);
    parts.handle.addEventListener("pointerup", this.onHandleUp);
    parts.handle.addEventListener("pointercancel", this.onHandleCancel);
    for (const backButton of parts.backButtons) backButton.addEventListener("click", this.back);
    for (const mainButton of parts.mainButtons) {
      mainButton.addEventListener("click", () => this.onMainButton(mainButton));
    }
    window.addEventListener("popstate", this.onPhoneBack);
    this.render();
  }

  /** Opens a view as the next step; a closed tray opens at half height, so the map stays in sight. */
  show = (view: string): void => {
    if (this.steps.length === 0) this.lastView = view;
    this.steps.push(view);
    if (this.height === "small") this.height = "half";
    this.addBackEntry();
    this.render();
  };

  /** Opens a view as the first step, replacing whatever was open. */
  open(view: string): void {
    this.steps = [];
    this.show(view);
  }

  /** Opens a view as the first step at half height, whatever the height was: the site card (docs/GUI.md, screen 8). */
  openAtHalf = (view: string): void => {
    this.open(view);
    this.height = "half";
    this.render();
  };

  /** One step back (UI-17, and the phone's Back button); the first step's back closes the tray. */
  back = (): void => {
    this.steps.pop();
    if (this.steps.length === 0) this.height = "small";
    this.render();
  };

  /** Closes the tray: no view, small height. */
  close = (): void => {
    this.steps = [];
    this.height = "small";
    this.render();
  };

  /** A built button opens its view, or closes it when it is open; a grey one says "Coming soon". */
  private onMainButton(button: HTMLButtonElement): void {
    const view = button.dataset["view"];
    if (view === undefined) {
      this.parts.showMessage(COMING_SOON);
      return;
    }
    const isOpen = this.steps[0] === view;
    if (isOpen) this.close();
    else this.open(view);
  }

  /**
   * The phone's Back button removed our history entry: one step back, and a new entry while a view
   * is still open. After the tray was closed by a tap, the entry stays, so one Back press does nothing.
   */
  private onPhoneBack = (): void => {
    this.hasBackEntry = false;
    if (this.steps.length === 0) return;
    this.back();
    if (this.steps.length > 0) this.addBackEntry();
  };

  /** Adds one history entry, at the same address, so the phone's Back button comes to the tray first. */
  private addBackEntry(): void {
    if (this.hasBackEntry) return;
    history.pushState({ tray: true }, "");
    this.hasBackEntry = true;
  }

  private onHandleDown = (event: PointerEvent): void => {
    this.dragStartY = event.clientY;
    this.fingerY = event.clientY;
    this.grabOffset = event.clientY - this.parts.sheet.getBoundingClientRect().top;
    this.isDragging = true;
    this.parts.sheet.classList.add("dragging"); // no slide while the sheet follows the finger
    this.parts.handle.setPointerCapture(event.pointerId); // the finger may leave the handle while dragging
  };

  /**
   * The finger moves on the handle: only its place is kept here, and the sheet follows it at the next
   * screen frame, at most once per frame however often the phone reports the finger (DESIGN.md section 13.8).
   */
  private onHandleMove = (event: PointerEvent): void => {
    if (!this.isDragging) return; // a mouse passing over the handle, with no button down
    this.fingerY = event.clientY;
    if (this.isFramePending) return;
    this.isFramePending = true;
    requestAnimationFrame(this.followFinger);
  };

  /**
   * Moves the sheet under the finger with transform only, so the phone does not lay out the page again;
   * never above its full height, nor below its handle and chips. offsetTop is the sheet's place at full height.
   */
  private followFinger = (): void => {
    this.isFramePending = false;
    if (!this.isDragging) return; // the finger left before this frame
    const sheet = this.parts.sheet;
    const lowest = sheet.offsetHeight - this.parts.handle.offsetHeight - this.parts.chips.offsetHeight;
    const wanted = this.fingerY - this.grabOffset - sheet.offsetTop;
    const offset = Math.min(Math.max(wanted, 0), lowest);
    sheet.style.transform = `translateY(${offset}px)`;
  };

  /** The drag ends: the sheet goes back to the CSS, which slides it to its height. */
  private endDrag(): void {
    this.isDragging = false;
    this.parts.sheet.style.removeProperty("transform");
    this.parts.sheet.classList.remove("dragging");
  }

  /** The browser took the finger away (a scroll, a call): the tray stays at its height. */
  private onHandleCancel = (): void => {
    this.endDrag();
    this.render();
  };

  /** The finger left the handle: a tap moves to the next height, a drag to the nearest one. */
  private onHandleUp = (event: PointerEvent): void => {
    this.endDrag();
    const moved = Math.abs(event.clientY - this.dragStartY);
    let height = nearestHeight(event.clientY, window.innerHeight);
    if (moved < TAP_DISTANCE_PX) height = NEXT_HEIGHT[this.height];
    this.setHeight(height);
  };

  /** Small closes the open view; a higher one opens the first view if none is open. */
  private setHeight(height: TrayHeight): void {
    if (height === "small") {
      this.close();
      return;
    }
    if (this.steps.length === 0) this.show(this.lastView);
    this.height = height;
    this.render();
  }

  /** Shows the top step's view and the height, and marks the pressed button. */
  private render(): void {
    const shown = this.steps.at(-1);
    for (const view of this.parts.views) view.hidden = view.dataset["view"] !== shown;
    this.parts.sheet.dataset["height"] = this.height;
    this.parts.body.dataset["tray"] = this.height;
    this.parts.body.dataset["view"] = shown ?? ""; // the card hides the button row (docs/GUI.md, screen 8)
    const root = this.steps[0];
    for (const mainButton of this.parts.mainButtons) {
      // prettier-ignore
      const isPressed = (root !== undefined) && (mainButton.dataset["view"] === root);
      mainButton.setAttribute("aria-pressed", String(isPressed));
    }
  }
}
