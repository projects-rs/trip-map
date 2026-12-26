// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Install help on Android (DESIGN.md section 3.1, plan PR 5): the first time the app
// opens in a browser on Android, not yet installed, a card offers "Install ZiziTripo".
// One tap opens Chrome's own install window when Chrome offers one; otherwise the card
// says which menu item installs it. Inside an app's own browser (WhatsApp, Telegram,
// Facebook, Instagram), which cannot install, it says to open the app in Chrome first.
// The iPhone's guide comes behind the same card in plan PR 27.

/**
 * The one thing kept on the phone: when the user closed the card, so it is not shown for
 * CLOSED_DAYS. A time, nothing personal, never sent anywhere (DESIGN.md section 14.2).
 */
const CLOSED_KEY = "trip-map.install-help-closed";

/** How long ✕ hides the card: long enough not to annoy, short enough to forgive a mistaken tap. */
const CLOSED_DAYS = 7;

/** One day, in milliseconds. */
const DAY_MS = 24 * 60 * 60 * 1000;

/** Finds an app's own browser, which cannot install a web app: WhatsApp's, Telegram's, Facebook's, Instagram's. */
const IN_APP_BROWSER = /WhatsApp|Telegram|FBAN|FBAV|Instagram/i;

/** Finds an Android phone. */
const ANDROID = /Android/i;

export const MSG_INTRO = "Install ZiziTripo on your home screen: it opens full screen, like an app.";
export const MSG_MENU_GUIDE =
  "To install ZiziTripo: tap ⋮ (Chrome's menu), then “Install app” or “Add to Home screen”.";
export const MSG_OPEN_IN_CHROME = "To install ZiziTripo, open it in Chrome: tap ⋮ (top right), then “Open in Chrome”.";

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
  /** Whether the app runs from the home screen now; asked again at each check. */
  isInstalled: () => boolean;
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
    // Coming back to the tab checks again: the app may have been installed or removed meanwhile.
    document.addEventListener("visibilitychange", this.onVisible);
    void this.check();
  }

  /**
   * Shows the card, or hides it. Shown only on Android, in a browser, not closed in the last
   * CLOSED_DAYS, and when Chrome does not report the app as installed on this phone.
   */
  private async check(): Promise<void> {
    if (!this.isWanted() || (await isInstalledOnPhone())) {
      this.parts.card.hidden = true;
      return;
    }

    // An app's own browser cannot install: it must open the app in Chrome first.
    if (IN_APP_BROWSER.test(this.parts.userAgent)) {
      this.show(MSG_OPEN_IN_CHROME, false);
      return;
    }
    this.show(MSG_INTRO, true);
  }

  /**
   * Whether the card is wanted, judged at once: on Android, in a browser, and not closed in the
   * last CLOSED_DAYS. It does not wait for Chrome's slower "installed?" answer, which check() adds.
   */
  private isWanted(): boolean {
    const isAndroid = ANDROID.test(this.parts.userAgent);
    return isAndroid && !this.parts.isInstalled() && !this.wasClosedRecently();
  }

  /** The tab is visible again: check again. */
  private onVisible = (): void => {
    if (document.visibilityState === "visible") void this.check();
  };

  /** Shows the card with a text, set as plain text (DESIGN.md section 14.3), and the button or not. */
  private show(text: string, withButton: boolean): void {
    this.parts.text.textContent = text;
    this.parts.installButton.hidden = !withButton;
    this.parts.card.hidden = false;
  }

  /**
   * Chrome offers to install: while our card is wanted (shown, or about to show), keep the offer for
   * its button and stop Chrome's own banner, so there is one place to install. When the card is not
   * wanted (closed, or never needed), Chrome may show its own banner (plan PR 5's security review).
   * Judged by isWanted(), not by the card being visible: Chrome sends its offer once, and it may
   * come before check() has shown the card; it was then lost, and the button could only guide.
   */
  private onOffer = (event: Event): void => {
    if (!isInstallOffer(event)) return;
    if (!this.isWanted()) return;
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

  /**
   * The app was installed: hide the card, and forget any ✕, so that removing the app later
   * gives a fresh start and the card can offer installing again.
   */
  private onInstalled = (): void => {
    this.parts.card.hidden = true;
    try {
      this.parts.storage?.removeItem(CLOSED_KEY);
    } catch {
      // Storage refused: nothing was kept, so nothing to forget.
    }
  };

  /** The user closed the card: hide it, and remember when, to keep it hidden for CLOSED_DAYS. */
  private onClose = (): void => {
    this.parts.card.hidden = true;
    try {
      this.parts.storage?.setItem(CLOSED_KEY, String(Date.now()));
    } catch {
      // Storage full or refused: the card shows again next time, which is harmless.
    }
  };

  /**
   * Whether the user closed the card in the last CLOSED_DAYS. A value that is not a time
   * (the "yes" of version 0.3.0, or anything else) counts as not closed.
   */
  private wasClosedRecently(): boolean {
    let value: string | null | undefined;
    try {
      value = this.parts.storage?.getItem(CLOSED_KEY);
    } catch {
      return false; // storage refused: treat as never closed
    }
    const closedAt = Number(value);
    // prettier-ignore
    if ((value === null) || (value === undefined) || !Number.isFinite(closedAt)) return false;
    return Date.now() - closedAt < CLOSED_DAYS * DAY_MS;
  }
}

/**
 * Whether Chrome reports this app as installed on the phone, so a browser tab does not offer
 * installing it again; and once it is removed, offers it again. Chrome on Android answers through
 * getInstalledRelatedApps, using the manifest's "related_applications"; other browsers lack it,
 * and then the answer is no.
 */
async function isInstalledOnPhone(): Promise<boolean> {
  const ask: unknown = Reflect.get(navigator, "getInstalledRelatedApps");
  if (typeof ask !== "function") return false;
  try {
    const apps: unknown = await Reflect.apply(ask, navigator, []);
    // prettier-ignore
    return Array.isArray(apps) && (apps.length > 0);
  } catch {
    return false; // the browser refused to answer: offer installing, which is harmless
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
