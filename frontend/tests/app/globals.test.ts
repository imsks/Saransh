import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "@jest/globals";

const css = readFileSync(
  path.resolve(__dirname, "../../src/app/globals.css"),
  "utf8",
);

function block(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = css.match(new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`));
  if (!match) throw new Error(`No ${selector} block in globals.css`);
  return match[1];
}

function tokens(body: string): Map<string, string> {
  const found = new Map<string, string>();
  for (const [, name, value] of Array.from(
    body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g),
  )) {
    found.set(name, value.trim());
  }
  return found;
}

const light = tokens(block(":root"));
const dark = tokens(block(".dark"));

describe("globals.css tokens", () => {
  it("aliases --background and --foreground to --paper and --ink", () => {
    expect(light.get("--background")).toBe("var(--paper)");
    expect(light.get("--foreground")).toBe("var(--ink)");
  });

  it("does not redeclare the aliases in dark mode", () => {
    expect(dark.has("--background")).toBe(false);
    expect(dark.has("--foreground")).toBe(false);
  });

  it("has no CTA shadow token left", () => {
    expect(css).not.toContain("cta-shadow");
  });

  it("switches to the compact layout under 820px tall, except inside a data-regular box", () => {
    expect(css).toMatch(/@custom-variant compact[\s\S]*max-height: 819\.98px[\s\S]*\[data-regular\]/);
  });

  it("uses the warm dark paper, not the retired cold value", () => {
    expect(dark.get("--paper")).toBe("#191816");
    expect(css).not.toContain("#111417");
  });

  it("defines every palette token in both themes", () => {
    const palette = Array.from(light.keys()).filter(
      (name) =>
        !name.startsWith("--sutra-") &&
        !["--background", "--foreground"].includes(name),
    );
    expect(palette.filter((name) => !dark.has(name))).toEqual([]);
    expect(Array.from(dark.keys()).filter((name) => !light.has(name))).toEqual(
      [],
    );
  });

  it("puts the deck on a black backdrop in both themes", () => {
    expect(light.get("--backdrop")).toBe("#000000");
    expect(dark.get("--backdrop")).toBe("#000000");
  });

  it("gives skeletons their own colours in both themes", () => {
    expect(light.get("--skeleton")).toBe("#e2e0d8");
    expect(light.get("--skeleton-shine")).toBe("#f3f2ee");
    expect(dark.get("--skeleton")).toBe("#2a2824");
    expect(dark.get("--skeleton-shine")).toBe("#34312c");
  });

  it("shimmers skeletons every 1.3s, keeps them still under reduced motion, and reveals them after 300ms", () => {
    expect(css).toMatch(/\.skeleton \{[^}]*animation: skeleton 1\.3s linear infinite/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)[^@]*\.skeleton \{\s*animation: none !important/);
    expect(css).toMatch(/\.reveal-late \{\s*animation: reveal 0s 300ms both/);
  });

  it("carries the v1.2 app tokens with the design-system values", () => {
    expect(light.get("--body")).toBe("#2d3139");
    expect(dark.get("--body")).toBe("#c9c6bf");
    expect(light.get("--on-red")).toBe("#ffffff");
    expect(dark.get("--on-red")).toBe("#191816");
    expect(dark.get("--card-shadow")).toBe("none");
  });

  it("defines the seven v1.3 topic accents in both themes", () => {
    const accents: [string, string, string][] = [
      ["politics", "#0b7f8a", "#86d6dc"],
      ["civic", "#2457d6", "#9db8f7"],
      ["education", "#6648d1", "#bfaef4"],
      ["crime", "#7a1f1f", "#f27474"],
      ["business", "#946f00", "#f2c94c"],
      ["entertainment", "#a21caf", "#e59bef"],
      ["sports", "#4d7c0f", "#a9d46a"],
    ];

    for (const [topic, lightValue, darkValue] of accents) {
      expect(light.get(`--topic-${topic}`)).toBe(lightValue);
      expect(dark.get(`--topic-${topic}`)).toBe(darkValue);
      expect(light.get(`--topic-${topic}-bg`)).toMatch(/^#[0-9a-f]{6}$/);
      const darkBg = (dark.get(`--topic-${topic}-bg`) ?? "")
        .replace(/\s+/g, " ")
        .trim();
      expect(darkBg).toMatch(
        new RegExp(
          `^color-mix\\s*\\(\\s*in srgb, var\\(--topic-${topic}\\) 18%, var\\(--card\\)\\s*\\)$`,
        ),
      );
    }

    expect(
      Array.from(light.keys()).filter((name) => name.startsWith("--topic-")),
    ).toHaveLength(accents.length * 2);
  });

  it("keeps the retired v1.2 topic tokens out", () => {
    for (const retired of ["edu", "health", "jobs", "transport"]) {
      expect(css).not.toMatch(
        new RegExp(`--(?:color-)?topic-${retired}(?![\\w])`),
      );
    }
  });

  it("exposes every palette token to Tailwind", () => {
    const theme = tokens(css.slice(css.indexOf("@theme inline")));
    const unmapped = Array.from(light.keys()).filter((name) => {
      if (name.startsWith("--sutra-")) return false;
      if (name === "--card-shadow" || name === "--print-shadow") return false;
      return theme.get(`--color-${name.slice(2)}`) !== `var(${name})`;
    });
    expect(unmapped).toEqual([]);
    expect(theme.get("--shadow-app-card")).toBe("var(--card-shadow)");
    expect(theme.get("--shadow-print")).toBe("var(--print-shadow)");
  });

  it("keeps the heading font rule in the base layer so font utilities can override it", () => {
    const unlayered = css.replace(/@layer base\s*\{[\s\S]*?\n\}/g, "");
    expect(unlayered).not.toMatch(/\bh1\s*,/);
  });

  it("points at every enabled button, in the base layer so cursor utilities still win", () => {
    const base = css.match(/@layer base\s*\{[\s\S]*?\n\}/)?.[0] ?? "";
    expect(base).toMatch(
      /button:not\(:disabled\),\s*\[role="button"\]:not\(\[aria-disabled="true"\]\)\s*\{\s*cursor: pointer;/,
    );
  });
});
