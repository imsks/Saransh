"use client";

import { useEffect } from "react";

import { track } from "@/lib/analytics";
import { registerServiceWorker } from "@/lib/pwa";

/** Registers the service worker and counts installs, however the reader started them. */
export default function PwaSetup() {
  useEffect(() => {
    registerServiceWorker();
    const installed = () => track("app_installed");
    window.addEventListener("appinstalled", installed);
    return () => window.removeEventListener("appinstalled", installed);
  }, []);

  return null;
}
