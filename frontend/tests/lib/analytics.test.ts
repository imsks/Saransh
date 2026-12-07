import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import type { PostHog } from "posthog-js";

let analytics: typeof import("@/lib/analytics");
let posthog: PostHog;
let init: jest.SpiedFunction<PostHog["init"]>;
let capture: jest.SpiedFunction<PostHog["capture"]>;
let identifySpy: jest.SpiedFunction<PostHog["identify"]>;
let reset: jest.SpiedFunction<PostHog["reset"]>;
let distinctId: string;
let boots: boolean;

// A fresh module per test: PostHog is initialized once per page load.
beforeEach(() => {
  jest.resetModules();
  process.env.NEXT_PUBLIC_POSTHOG_KEY = "test-key";
  posthog = require("posthog-js").default;
  analytics = require("@/lib/analytics");
  distinctId = "anon-1";
  boots = true;
  posthog.__loaded = false;
  init = jest.spyOn(posthog, "init").mockImplementation(() => {
    posthog.__loaded = boots;
    return posthog;
  });
  capture = jest.spyOn(posthog, "capture").mockImplementation(() => undefined);
  identifySpy = jest.spyOn(posthog, "identify").mockImplementation(() => {});
  reset = jest.spyOn(posthog, "reset").mockImplementation(() => {});
  jest.spyOn(posthog, "get_distinct_id").mockImplementation(() => distinctId);
});

afterEach(() => {
  jest.restoreAllMocks();
  delete process.env.NEXT_PUBLIC_POSTHOG_KEY;
});

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("analytics", () => {
  it("does nothing until PostHog has booted", async () => {
    boots = false;
    analytics.track("sign_in_clicked", { location: "hero" });
    analytics.identify("google-1", true);
    analytics.forgetUser();
    await flush();

    expect(capture).not.toHaveBeenCalled();
    expect(identifySpy).not.toHaveBeenCalled();
    expect(reset).not.toHaveBeenCalled();
  });

  it("initializes once, before capturing an event fired during startup", async () => {
    analytics.track("guest_end_shown", { cards_seen: 6, reason: "limit" });
    analytics.track("sign_in_clicked", { location: "guest_end" });
    await flush();

    expect(init).toHaveBeenCalledTimes(1);
    expect(capture.mock.calls).toEqual([
      ["guest_end_shown", { cards_seen: 6, reason: "limit" }],
      ["sign_in_clicked", { location: "guest_end" }],
    ]);
  });

  it("merges the anonymous visitor into the User id once, then reports sign-in", async () => {
    analytics.identify("google-1", true);
    await flush();
    distinctId = "google-1";
    analytics.identify("google-1", true);
    await flush();

    expect(identifySpy.mock.calls).toEqual([["google-1"]]);
    expect(capture.mock.calls).toEqual([["signed_in", { new_user: true }]]);
  });

  it("forgets the User on sign out", async () => {
    analytics.forgetUser();
    await flush();

    expect(reset).toHaveBeenCalledTimes(1);
  });

  it("never imports the SDK without a key", async () => {
    delete process.env.NEXT_PUBLIC_POSTHOG_KEY;
    const imported = jest.fn();
    jest.resetModules();
    jest.doMock("posthog-js", () => {
      imported();
      return {};
    });
    const keyless: typeof analytics = require("@/lib/analytics");

    keyless.initAnalytics();
    keyless.track("sign_in_clicked", { location: "hero" });
    keyless.identify("google-1", true);
    keyless.forgetUser();
    await flush();

    expect(imported).not.toHaveBeenCalled();
    jest.dontMock("posthog-js");
  });

  it("swallows a capture that throws", async () => {
    capture.mockImplementation(() => {
      throw new Error("blocked");
    });
    analytics.track("sign_in_clicked", { location: "hero" });
    await flush();

    expect(capture).toHaveBeenCalledTimes(1);
  });
});
