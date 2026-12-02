/** @jest-environment node */
import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";

import { GET } from "@/app/api/me/deck/route";
import { POST } from "@/app/api/me/read/route";

jest.mock("@/lib/reader", () => ({ getReader: async () => reader }));

let reader: { id: string } | null;
const fetchMock = jest.fn() as jest.MockedFunction<typeof fetch>;

const post = (body: string) => POST(new Request("http://localhost/api/me/read", { method: "POST", body }));

beforeEach(() => {
  reader = { id: "google-1" };
  global.fetch = fetchMock as typeof fetch;
});

afterEach(() => {
  fetchMock.mockReset();
  jest.restoreAllMocks();
});

describe("/api/me", () => {
  it("answers 401 to a Guest without calling the API", async () => {
    reader = null;

    expect((await GET()).status).toBe(401);
    expect((await post('{"story_ids":["a"]}')).status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reads the deck as the session's User", async () => {
    fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ({ state: "caught_up" }) } as Response);

    await expect((await GET()).json()).resolves.toEqual({ state: "caught_up" });
    expect(fetchMock.mock.calls[0][1]?.headers).toMatchObject({ "X-User-Id": "google-1" });
  });

  it("forwards only the Story ids", async () => {
    fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ({ read_today: 1 }) } as Response);

    const response = await post('{"story_ids":["a"],"user_id":"someone-else"}');

    await expect(response.json()).resolves.toEqual({ read_today: 1 });
    const init = fetchMock.mock.calls[0][1];
    expect(init?.body).toBe('{"story_ids":["a"]}');
    expect(init?.headers).toMatchObject({ "X-User-Id": "google-1" });
  });

  it.each(["not json", "{}"])("answers 422 to %s", async (body) => {
    expect((await post(body)).status).toBe(422);
  });

  it("answers 502 when the API fails", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));

    expect((await GET()).status).toBe(502);
    expect((await post('{"story_ids":["a"]}')).status).toBe(502);
  });
});
