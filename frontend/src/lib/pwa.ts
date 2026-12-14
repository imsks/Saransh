/** The light theme's paper and ink, fixed: the manifest cannot follow the reader's theme. */
export const APP_BACKGROUND = "#eeedea";
export const APP_THEME = "#0f1419";

export const SERVICE_WORKER_PATH = "/sw.js";

/** Chromium's install offer; not in TypeScript's DOM types. */
export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

declare global {
  interface Window {
    __saranshInstall?: BeforeInstallPromptEvent | null;
  }
}

const CHANGE = "saransh:install-change";

/**
 * Runs before hydration: the browser offers the install once per page, often
 * before React is up. Holding the offer back hides Chrome's own banner, so the
 * app's Install buttons ask instead.
 */
export const pwaInitScript = `(function () {
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    window.__saranshInstall = e;
    window.dispatchEvent(new Event("${CHANGE}"));
  });
  window.addEventListener("appinstalled", function () {
    window.__saranshInstall = null;
    window.dispatchEvent(new Event("${CHANGE}"));
  });
})();`;

/** `prompt`: the browser can install; `ios`: only Share → Add to Home Screen can; `none`: installed or unsupported. */
export type InstallState = "prompt" | "ios" | "none";

function standalone(): boolean {
  return (
    window.matchMedia?.("(display-mode: standalone)")?.matches === true ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIos(): boolean {
  const ua = navigator.userAgent;
  // iPadOS reports itself as a Mac; touch tells them apart.
  return /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
}

export function installState(): InstallState {
  if (standalone()) return "none";
  if (window.__saranshInstall) return "prompt";
  return isIos() ? "ios" : "none";
}

/** Calls `onChange` whenever `installState()` may have changed. */
export function subscribeInstall(onChange: () => void) {
  window.addEventListener(CHANGE, onChange);
  return () => window.removeEventListener(CHANGE, onChange);
}

/** Shows the browser's install dialog; `undefined` when there is no offer to show. */
export async function promptInstall(): Promise<"accepted" | "dismissed" | undefined> {
  const offer = window.__saranshInstall;
  if (!offer) return undefined;
  // An offer can be shown only once.
  window.__saranshInstall = null;
  window.dispatchEvent(new Event(CHANGE));
  await offer.prompt();
  return (await offer.userChoice).outcome;
}

/** Production only: a worker in dev would outlive restarts and confuse hot reload. */
export function registerServiceWorker() {
  if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
  navigator.serviceWorker.register(SERVICE_WORKER_PATH).catch(() => undefined);
}
