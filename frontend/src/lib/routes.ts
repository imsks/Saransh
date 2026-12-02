export const ROUTES = {
  home: "/",
  read: "/read",
  onboarding: "/onboarding",
  contribute: "/#contribute",
  privacy: "/privacy",
} as const;

export const sharedStoryPath = (id: string) => `/s/${id}`;

export function isSharedStoryPath(pathname: string | null | undefined): boolean {
  return pathname?.startsWith("/s/") ?? false;
}

export const EXTERNAL = {
  repo: "https://github.com/imsks/Saransh",
  issues: "https://github.com/imsks/Saransh/issues",
  rajniti: "https://rajniti-app.vercel.app",
  maintainer: "https://github.com/imsks",
} as const;
