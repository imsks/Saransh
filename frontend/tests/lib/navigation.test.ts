import { describe, expect, it } from "@jest/globals";

import { reloadTo } from "@/lib/navigation";

describe("reloadTo", () => {
  it("replaces the current page with the given path", () => {
    // jsdom implements only same-document navigation, so a fragment shows the replace.
    reloadTo("/#read");

    expect(window.location.pathname).toBe("/");
    expect(window.location.hash).toBe("#read");
  });
});
