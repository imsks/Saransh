import { NextResponse } from "next/server";

import type { ApiDeck } from "@/lib/deck";
import { logger } from "@/lib/logger";
import { getReader } from "@/lib/reader";
import { backend } from "@/lib/server-api";

export const dynamic = "force-dynamic";

export async function GET() {
  const reader = await getReader();
  if (!reader) return NextResponse.json({ detail: "Sign in first" }, { status: 401 });
  try {
    return NextResponse.json(await backend<ApiDeck>("/me/deck", { userId: reader.id }));
  } catch (err) {
    logger.error({ err }, "deck.fetch_failed");
    return NextResponse.json({ detail: "Couldn't load stories" }, { status: 502 });
  }
}
