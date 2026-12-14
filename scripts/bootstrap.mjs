import pg from "pg";
import { readFile } from "node:fs/promises";

async function bootstrap() {
  const db = new pg.Client({
    connectionString: process.env.DATABASE_PRIVATE_URL,
    connectionTimeoutMillis: 10000,
  });
  await db.connect();
  try {
    await db.query("BEGIN");
    await db.query("SELECT pg_advisory_xact_lock(700031)");
    const {
      rows: [{ schema }],
    } = await db.query(
      "select case when to_regclass('auth.users') is not null then 'auth' when to_regclass('public.users') is not null then 'public' end as schema",
    );
    if (!schema) throw Error("Waiting for Supabase Auth migrations");
    const migration = await readFile(
      new URL("../supabase/railway.sql", import.meta.url),
      "utf8",
    );
    await db.query(migration.replaceAll("AUTH_SCHEMA.", schema + "."));
    await db.query("COMMIT");
    console.info("7stories schema ready");
  } finally {
    await db.end();
  }
}
if (process.env.DATABASE_PRIVATE_URL && process.env.SUPABASE_REST_URL) {
  for (let i = 0; i < 6; i++) {
    try {
      await bootstrap();
      break;
    } catch (error) {
      console.error(
        "Database initialization:",
        error.code || "unavailable",
        error.position || "",
      );
      if (i === 5) process.exit(1);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
}
if (process.env.OPENAI_API_KEY) {
  const status = await fetch("https://api.openai.com/v1/models/gpt-4.1", {
    headers: { Authorization: "Bearer " + process.env.OPENAI_API_KEY },
    signal: AbortSignal.timeout(6000),
  })
    .then((r) => r.status)
    .catch(() => "unavailable");
  console.info("OpenAI model access check:", status);
}
