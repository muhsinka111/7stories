export async function register() {
  // Temporary model check. Remove with src/lib/falCheck.ts.
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.FAL_CHECK_RUN) {
    const { falCheck } = await import("./lib/falCheck");
    falCheck().catch((e) => console.warn("fal check", (e as Error).message));
  }
  if (
    process.env.NEXT_RUNTIME === "nodejs" &&
    process.env.DATABASE_PRIVATE_URL &&
    process.env.DASHSCOPE_API_KEY
  ) {
    const { tick } = await import("./lib/wan");
    setInterval(
      () => tick().catch(() => console.warn("Movie worker unavailable")),
      20000,
    ).unref();
  }
}
