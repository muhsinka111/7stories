export async function register() {
  // Temporary one-off remake. Remove with src/lib/remake.ts.
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.REMAKE_RUN) {
    const { remake } = await import("./lib/remake");
    remake().catch((e) => console.warn("remake", (e as Error).message));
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
