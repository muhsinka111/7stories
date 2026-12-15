// Switch to the verified custom hostname at build time once its certificate is active.
export const base = new URL(
  process.env.PUBLIC_SITE_URL || "https://7stories-production.up.railway.app",
).origin;
