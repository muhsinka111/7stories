export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.DATABASE_PRIVATE_URL) {
    const { startShowcase } = await import("./lib/showcase");
    setTimeout(
      () =>
        startShowcase().catch((e) =>
          console.warn("Showcase start failed:", String(e?.message ?? e).slice(0, 200)),
        ),
      5000,
    );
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
    const { runProjectWorker } = await import("./lib/projects");
    setInterval(
      () => runProjectWorker().catch(() => console.warn("Project worker unavailable")),
      15000,
    ).unref();
  }
}
