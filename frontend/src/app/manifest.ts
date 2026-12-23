import type { MetadataRoute } from "next";

import { APP_BACKGROUND, APP_THEME } from "@/lib/pwa";
import { ROUTES } from "@/lib/routes";
import { defaultDescription, SITE_NAME, SITE_TAGLINE } from "@/lib/seo/site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: ROUTES.read,
    name: `${SITE_NAME} — ${SITE_TAGLINE}`,
    short_name: SITE_NAME,
    description: defaultDescription,
    // The installed app opens on the deck, not the landing page.
    start_url: ROUTES.read,
    scope: ROUTES.home,
    display: "standalone",
    background_color: APP_BACKGROUND,
    theme_color: APP_THEME,
    lang: "en-IN",
    categories: ["news"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
