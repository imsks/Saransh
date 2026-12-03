import { getServerSession } from "next-auth";

import { authOptions } from "@/lib/auth";

/** Server only: the signed-in reader's session, or null for a Guest or an expired sign-in. */
export async function getReader() {
  const session = await getServerSession(authOptions);
  return session && !session.expired && session.user.id ? session.user : null;
}
