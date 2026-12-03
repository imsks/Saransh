import { NextResponse } from "next/server";

import { logger } from "@/lib/logger";
import { getReader } from "@/lib/reader";
import { backend } from "@/lib/server-api";

/** The reader comes from the session; only the Story ids come from the browser. */
export async function POST(request: Request) {
  const reader = await getReader();
  if (!reader) return NextResponse.json({ detail: "Sign in first" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { story_ids?: unknown } | null;
  if (!Array.isArray(body?.story_ids)) {
    return NextResponse.json({ detail: "story_ids is required" }, { status: 422 });
  }
  try {
    const result = await backend<{ read_today: number }>("/me/read", {
      method: "POST",
      userId: reader.id,
      body: JSON.stringify({ story_ids: body.story_ids }),
    });
    return NextResponse.json(result);
  } catch (err) {
    logger.error({ err }, "deck.read_failed");
    return NextResponse.json({ detail: "Couldn't record reading" }, { status: 502 });
  }
}
