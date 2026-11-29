/**
 * @jest-environment node
 */
import { describe, expect, it } from "@jest/globals";
import { getToken } from "next-auth/jwt";
import { NextRequest } from "next/server";

import { config, middleware } from "@/middleware";

jest.mock("next-auth/jwt", () => ({ getToken: jest.fn() }));

const mockedToken = getToken as jest.MockedFunction<typeof getToken>;

async function visit(path: string, token: object | null) {
  mockedToken.mockResolvedValueOnce(token as never);
  const response = await middleware(new NextRequest(`https://saransh.test${path}`));
  return response.headers.get("location");
}

describe("middleware", () => {
  it("runs on the deck and onboarding only", () => {
    expect(config.matcher).toEqual(["/read", "/onboarding"]);
  });

  it("lets guests read stories", async () => {
    expect(await visit("/read", null)).toBeNull();
  });

  it("sends a signed-in User who has not completed setup to onboarding", async () => {
    expect(await visit("/read", { userId: "google-1", onboarded: false })).toBe(
      "https://saransh.test/onboarding",
    );
  });

  it("lets an onboarded User read stories", async () => {
    expect(await visit("/read", { userId: "google-1", onboarded: true })).toBeNull();
  });

  it("treats a token without a User id as a guest", async () => {
    expect(await visit("/read", { onboarded: false })).toBeNull();
  });

  it("treats an expired token as a guest", async () => {
    expect(await visit("/read", { userId: "google-1", expired: true })).toBeNull();
  });

  it("keeps guests out of onboarding", async () => {
    expect(await visit("/onboarding", null)).toBe("https://saransh.test/");
  });

  it("keeps an expired session out of onboarding", async () => {
    expect(await visit("/onboarding", { userId: "google-1", expired: true })).toBe(
      "https://saransh.test/",
    );
  });

  it("never shows onboarding again once it is done", async () => {
    expect(await visit("/onboarding", { userId: "google-1", onboarded: true })).toBe(
      "https://saransh.test/read",
    );
  });

  it("shows onboarding to a User who has not completed setup", async () => {
    expect(await visit("/onboarding", { userId: "google-1", onboarded: false })).toBeNull();
  });
});
