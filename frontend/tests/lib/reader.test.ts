import { describe, expect, it } from "@jest/globals";
import { getServerSession } from "next-auth";

import { getReader } from "@/lib/reader";

jest.mock("next-auth", () => ({ getServerSession: jest.fn() }));
jest.mock("@/lib/auth", () => ({ authOptions: {} }));

const session = getServerSession as jest.MockedFunction<typeof getServerSession>;
const user = { id: "google-1" };

describe("getReader", () => {
  it.each([
    ["a signed-in reader", { user }, user],
    ["a Guest", null, null],
    ["an expired sign-in", { user, expired: true }, null],
    ["a session with no User id", { user: { id: "" } }, null],
  ])("handles %s", async (_, value, expected) => {
    session.mockResolvedValueOnce(value as never);

    await expect(getReader()).resolves.toEqual(expected);
  });
});
