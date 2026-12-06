"use client";

import { useEffect } from "react";

import { clearGuestCookie } from "@/lib/guest";

/** Drops the Guest cookie once its reading has carried over to the User. */
export default function ClearGuestCookie() {
  useEffect(clearGuestCookie, []);
  return null;
}
