// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Install help on Android (DESIGN.md section 3.1, plan PR 5): the first time the app
// opens in a browser on Android, not yet installed, a card offers "Install Trip Map".
// One tap opens Chrome's own install window when Chrome offers one; otherwise the card
// says which menu item installs it. Inside an app's own browser (WhatsApp, Telegram,
// Facebook, Instagram), which cannot install, it says to open the app in Chrome first.
// The iPhone's guide comes behind the same card in plan PR 27.

/**
 * The one thing kept on the phone: that the user closed the card, so it is not shown
 * again. A flag, nothing personal, never sent anywhere (DESIGN.md section 14.2).
 */
const CLOSED_KEY = "trip-map.install-help-closed";

/** Finds an app's own browser, which cannot install a web app: WhatsApp's, Telegram's, Facebook's, Instagram's. */
const IN_APP_BROWSER = /WhatsApp|Telegram|FBAN|FBAV|Instagram/i;

/** Finds an Android phone. */
const ANDROID = /Android/i;

export const MSG_INTRO = "Install Trip Map on your home screen: it opens full screen, like an app.";
export const MSG_MENU_GUIDE = "To install Trip Map: tap ⋮ (top right), then “Install app” or “Add to Home screen”.";
export const MSG_OPEN_IN_CHROME = "To install Trip Map, open it in Chrome: tap ⋮ (top right), then “Open in Chrome”.";

/** Chrome's install offer: an event with a prompt() method, which opens Chrome's install window. */
type InstallOffer = Event & { prompt: () => Promise<void> };

/** Whether an event is Chrome's install offer: it carries a prompt() method. */
function isInstallOffer(event: Event): event is InstallOffer {
  return typeof Reflect.get(event, "prompt") === "function";
}

/** The page's elements and facts the install card needs; given by main.ts. */
export type InstallHelpParts = {
  card: HTMLElement;
  text: HTMLParagraphElement;
  installButton: HTMLButtonElement;
  closeButton: HTMLButtonElement;
  /** The browser's user agent text, which names the phone and the browser. */
  userAgent: string;
  /** Whether the app already runs from the home screen. */
  isInstalled: boolean;
  /** Where the "closed" flag is kept; null when the browser refuses storage. */
  storage: Storage | null;
};

/**
 * The install card: shown on Android until the app is installed or the card is closed.
 * Methods the browser calls back (the on... fields) are arrow functions, so they keep "this".
 */
export class InstallHelp {
  /** Chrome's install offer, kept until the user taps the button; null when Chrome has made none. */
  private offer: InstallOffer | null = null;

  constructor(private readonly parts: InstallHelpParts) {
    window.addEventListener("beforeinstallprompt", this.onOffer);
    window.addEventListener("appinstalled", this.onInstalled);
    parts.installButton.addEventListener("click", this.onInstallTap);
    parts.closeButton.addEventListener("click", this.onClose);
    this.showIfNeeded();
  }

  /** Shows the card only on Android, in a browser, when it was never closed. */
  private showIfNeeded(): void {
    const isAndroid = ANDROID.test(this.parts.userAgent);
    if (!isAndroid || this.parts.isInstalled || this.wasClosed()) return;

    // An app's own browser cannot install: it must open the app in Chrome first.
    if (IN_APP_BROWSER.test(this.parts.userAgent)) {
      this.show(MSG_OPEN_IN_CHROME, false);
      return;
    }
    this.show(MSG_INTRO, true);
  }

  /** Shows the card with a text, set as plain text (DESIGN.md section 14.3), and the button or not. */
  private show(text: string, withButton: boolean): void {
    this.parts.text.textContent = text;
    this.parts.installButton.hidden = !withButton;
    this.parts.card.hidden = false;
  }

  /**
   * Chrome offers to install: while our card shows, keep the offer for its button and stop Chrome's
   * own banner, so there is one place to install. When the card is not shown (closed, or never
   * needed), Chrome may show its own banner (plan PR 5's security review).
   */
  private onOffer = (event: Event): void => {
    if (!isInstallOffer(event)) return;
    if (this.parts.card.hidden) return;
    event.preventDefault();
    this.offer = event;
  };

  /** The button: Chrome's install window when Chrome made an offer; otherwise, the menu's item. */
  private onInstallTap = (): void => {
    const offer = this.offer;
    if (offer === null) {
      this.show(MSG_MENU_GUIDE, false);
      return;
    }
    this.offer = null; // an offer can be used only once
    offer.prompt().catch(() => this.show(MSG_MENU_GUIDE, false));
  };

  /** The app was installed: the card is no longer needed. */
  private onInstalled = (): void => {
    this.parts.card.hidden = true;
  };

  /** The user closed the card: hide it, and remember not to show it again. */
  private onClose = (): void => {
    this.parts.card.hidden = true;
    try {
      this.parts.storage?.setItem(CLOSED_KEY, "yes");
    } catch {
      // Storage full or refused: the card shows again next time, which is harmless.
    }
  };

  /** Whether the user closed the card before. */
  private wasClosed(): boolean {
    try {
      return this.parts.storage?.getItem(CLOSED_KEY) === "yes";
    } catch {
      return false; // storage refused: treat as never closed
    }
  }
}

/** The browser's storage, or null when it refuses it (some private modes throw on access). */
export function browserStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
