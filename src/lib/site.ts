// Canonical public origin. Override with PUBLIC_SITE_URL at build time if the domain changes.
export const base = new URL(
  process.env.PUBLIC_SITE_URL || "https://www.7stories.com",
).origin;
