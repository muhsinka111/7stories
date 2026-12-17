import { enabled } from "@/lib/signin";
import { base } from "@/lib/site";
import { owner, studioSettings } from "@/lib/owner";
import { applyChange } from "@/lib/adminActions";
import { overview, users, user, movies, orders, activity, csv } from "@/lib/adminData";
const fail = (error: string, status = 400) =>
  Response.json({ error }, { status });
const views = {
  overview,
  activity: async () => ({ log: await activity() }),
} as const;
export async function GET(req: Request) {
  const actor = await owner();
  if (!actor) return fail("Verify owner access again.", 403);
  const s = new URL(req.url).searchParams,
    view = s.get("view") || "overview";
  const headers = { "Cache-Control": "private, no-store" };
  // Spreadsheet downloads of users, movies or orders with the current filters.
  if (view === "export") {
    const what = s.get("what");
    const [rows, columns] =
      what === "users"
        ? [(await users(s, true)).users, ["id", "email", "created_at", "plan", "credits", "suspended", "verified_at", "movies", "paid", "last_active"]]
        : what === "movies"
          ? [(await movies(s, true)).movies, ["id", "created_at", "email", "user_id", "title", "seconds", "resolution", "model", "cost", "provider_usd", "previous"]]
          : what === "orders"
            ? [(await orders(s, true)).orders, ["id", "created_at", "email", "user_id", "package_key", "credits", "amount", "status", "checkout_id"]]
            : [null, []];
    if (!rows) return fail("Unknown export.");
    return new Response(csv(rows, columns as string[]), {
      headers: {
        ...headers,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="7stories-${what}-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  }
  let body: unknown;
  if (view === "users") body = await users(s);
  else if (view === "user") {
    body = await user(s.get("id") || "");
    if (!body) return fail("Account not found.", 404);
  } else if (view === "movies") body = await movies(s);
  else if (view === "orders") body = await orders(s);
  else if (view === "settings")
    body = { providers: enabled(), origin: base, settings: await studioSettings() };
  else if (view in views) body = await views[view as keyof typeof views]();
  else return fail("Unknown view.");
  return Response.json({ me: actor.id, ...(body as object) }, { headers });
}
export async function POST(req: Request) {
  if (
    req.headers.get("x-studio-action") !== "owner" ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return fail("Invalid request.", 403);
  const actor = await owner();
  if (!actor) return fail("Verify owner access again.", 403);
  return applyChange(actor, await req.json().catch(() => null));
}
