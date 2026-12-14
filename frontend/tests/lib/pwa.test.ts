import { afterEach, describe, expect, it, jest } from "@jest/globals";

import {
  installState,
  promptInstall,
  pwaInitScript,
  registerServiceWorker,
  subscribeInstall,
  type BeforeInstallPromptEvent,
} from "@/lib/pwa";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1";
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15";
const env = process.env as Record<string, string | undefined>;
const NODE_ENV = env.NODE_ENV;

function offer(outcome: "accepted" | "dismissed" = "accepted") {
  const event = new Event("beforeinstallprompt", { cancelable: true }) as BeforeInstallPromptEvent;
  Object.assign(event, {
    prompt: jest.fn(() => Promise.resolve()),
    userChoice: Promise.resolve({ outcome }),
  });
  return event;
}

function as(ua: string, touchPoints = 0) {
  jest.spyOn(navigator, "userAgent", "get").mockReturnValue(ua);
  Object.defineProperty(navigator, "maxTouchPoints", { value: touchPoints, configurable: true });
}

afterEach(() => {
  jest.restoreAllMocks();
  delete window.__saranshInstall;
  delete (window as Partial<Window>).matchMedia;
  delete (navigator as Navigator & { standalone?: boolean }).standalone;
  delete (navigator as { serviceWorker?: unknown }).serviceWorker;
  env.NODE_ENV = NODE_ENV;
});

describe("installState", () => {
  it("is none in a desktop browser with no offer", () => {
    expect(installState()).toBe("none");
  });

  it("is prompt while the browser's offer is held", () => {
    window.__saranshInstall = offer();
    expect(installState()).toBe("prompt");
  });

  it("is ios on an iPhone and an iPad, which report no offer", () => {
    as(IPHONE);
    expect(installState()).toBe("ios");
    as(MAC, 5);
    expect(installState()).toBe("ios");
    as(MAC, 0);
    expect(installState()).toBe("none");
  });

  it("is none once running as the installed app", () => {
    window.__saranshInstall = offer();
    window.matchMedia = ((query: string) => ({ matches: query === "(display-mode: standalone)" })) as typeof window.matchMedia;
    expect(installState()).toBe("none");

    delete (window as Partial<Window>).matchMedia;
    as(IPHONE);
    Object.defineProperty(navigator, "standalone", { value: true, configurable: true });
    expect(installState()).toBe("none");
  });
});

describe("pwaInitScript", () => {
  it("holds the browser's offer back and drops it once installed", () => {
    const onChange = jest.fn();
    const unsubscribe = subscribeInstall(onChange);
    const listeners = jest.spyOn(window, "addEventListener");
    new Function(pwaInitScript)();

    const event = offer();
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(installState()).toBe("prompt");
    expect(onChange).toHaveBeenCalledTimes(1);

    window.dispatchEvent(new Event("appinstalled"));
    expect(window.__saranshInstall).toBeNull();
    expect(installState()).toBe("none");
    expect(onChange).toHaveBeenCalledTimes(2);

    unsubscribe();
    window.dispatchEvent(new Event("appinstalled"));
    expect(onChange).toHaveBeenCalledTimes(2);

    listeners.mock.calls.forEach(([type, listener]) => window.removeEventListener(type, listener));
  });
});

describe("promptInstall", () => {
  it("shows the held offer once and reports the answer", async () => {
    const event = offer("dismissed");
    window.__saranshInstall = event;

    await expect(promptInstall()).resolves.toBe("dismissed");
    expect(event.prompt).toHaveBeenCalledTimes(1);
    expect(window.__saranshInstall).toBeNull();
    await expect(promptInstall()).resolves.toBeUndefined();
  });
});

describe("registerServiceWorker", () => {
  function fakeWorker(register: () => Promise<unknown>) {
    Object.defineProperty(navigator, "serviceWorker", { value: { register: jest.fn(register) }, configurable: true });
    return navigator.serviceWorker.register as jest.Mock;
  }

  it("registers /sw.js in production and ignores a refusal", async () => {
    env.NODE_ENV = "production";
    const register = fakeWorker(() => Promise.reject(new Error("blocked")));
    registerServiceWorker();
    await Promise.resolve();
    expect(register).toHaveBeenCalledWith("/sw.js");
  });

  it("registers nothing in development", () => {
    env.NODE_ENV = "development";
    const register = fakeWorker(() => Promise.resolve());
    registerServiceWorker();
    expect(register).not.toHaveBeenCalled();
  });

  it("does nothing where service workers are unsupported", () => {
    env.NODE_ENV = "production";
    expect(() => registerServiceWorker()).not.toThrow();
  });
});
