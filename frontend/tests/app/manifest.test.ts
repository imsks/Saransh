import { readFileSync } from "fs";
import { join } from "path";

import { describe, expect, it } from "@jest/globals";

import manifest from "@/app/manifest";

const PUBLIC = join(__dirname, "../../public");

describe("web app manifest", () => {
  it("installs as a standalone app that opens on the deck", () => {
    const app = manifest();
    expect(app).toMatchObject({
      short_name: "Saransh",
      start_url: "/read",
      scope: "/",
      display: "standalone",
      background_color: "#eeedea",
      theme_color: "#0f1419",
    });
  });

  it("lists PNG icons that exist at their stated sizes, one of them maskable", () => {
    const icons = manifest().icons ?? [];
    expect(icons.map((icon) => icon.sizes)).toEqual(expect.arrayContaining(["192x192", "512x512"]));
    expect(icons.some((icon) => icon.purpose === "maskable")).toBe(true);

    for (const icon of icons) {
      const png = readFileSync(join(PUBLIC, icon.src));
      const size = Number(icon.sizes!.split("x")[0]);
      expect(icon.type).toBe("image/png");
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([size, size]);
    }
  });

  it("ships a service worker that answers navigations and caches nothing", () => {
    const worker = readFileSync(join(PUBLIC, "sw.js"), "utf8");
    expect(worker).toContain('addEventListener("fetch"');
    expect(worker).toContain('request.mode !== "navigate"');
    expect(worker).not.toMatch(/caches\.|cache\.put/);
  });
});
