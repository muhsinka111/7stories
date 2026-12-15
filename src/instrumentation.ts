export async function register() {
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
