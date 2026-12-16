import Stripe from "stripe";
import { getCreditPack, packCredits } from "@/lib/credits";
import { pool } from "@/lib/movies";
import { getSessionToken } from "@/lib/session";
import { allowRequest, getVerifiedUser } from "@/lib/supabase";
import { checkoutEnabled, paymentLinks } from "@/lib/checkout";

export async function POST(req: Request) {
  const user = await getVerifiedUser(await getSessionToken());
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  const body = (await req.json().catch(() => null)) ?? {};
  // Pay for one movie at checkout: charge what the balance doesn't cover.
  const cents = Number(body.amountCents);
  const pack = body.movie
    ? Number.isInteger(cents) && cents > 0 && cents <= 100000
      ? {
          key: "movie",
          credits: Math.ceil(Math.max(50, cents) / 5),
          usd: (Math.ceil(Math.max(50, cents) / 5) * 5) / 100,
        }
      : undefined
    : getCreditPack(body.packageKey);
  const draft =
    typeof body.draft === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(body.draft)
      ? body.draft
      : "";
  if (!pack)
    return Response.json({ error: "invalid_package" }, { status: 400 });
  if (!(await allowRequest("purchase:" + user.id, 20)))
    return Response.json(
      { message: "Too many requests. Please try later." },
      { status: 429 },
    );
  if (
    pack.key === "movie" &&
    !(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_WEBHOOK_SECRET)
  )
    return Response.json(
      { message: "Paying per movie isn't switched on yet. Add funds instead." },
      { status: 503 },
    );
  const live = checkoutEnabled();
  const link = paymentLinks()?.[pack.key];
  if (live && link && user.email) {
    const url = new URL(link.url);
    url.searchParams.set("locked_prefilled_email", user.email);
    return Response.json(
      { url: url.href },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  }
  const {
    rows: [order],
  } = await pool.query(
    "insert into seven.purchases(user_id,package_key,credits,amount_usd,status) values($1,$2,$3,$4,$5) returning id",
    [user.id, pack.key, packCredits(pack), pack.usd, live ? "checkout" : "pending"],
  );
  if (!live)
    return Response.json({
      message: "Request recorded. No payment taken. Track it in Billing.",
    });
  try {
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
    const base = process.env.SITE_URL || "https://www.7stories.com";
    const session = await stripe.checkout.sessions.create(
      {
        mode: "payment",
        client_reference_id: order.id,
        customer_email: user.email,
        metadata: { account: user.id, order: order.id },
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: "usd",
              unit_amount: Math.round(pack.usd * 100),
              product_data: {
                name:
                  pack.key === "movie"
                    ? "7Stories movie"
                    : "7Stories balance top-up",
              },
            },
          },
        ],
        success_url:
          pack.key === "movie" && draft
            ? base + "/dashboard?create=video&payment=paid&draft=" + draft
            : base + "/dashboard?tab=billing&payment=returned",
        cancel_url:
          pack.key === "movie" && draft
            ? base + "/dashboard?create=video&payment=cancelled&draft=" + draft
            : base + "/dashboard?tab=billing&payment=cancelled",
      },
      { idempotencyKey: order.id },
    );
    if (!session.url) throw Error("Missing checkout URL");
    await pool.query("update seven.purchases set checkout_id=$1 where id=$2", [
      session.id,
      order.id,
    ]);
    return Response.json({ url: session.url });
  } catch {
    await pool.query(
      "update seven.purchases set status='failed' where id=$1 and status='checkout'",
      [order.id],
    );
    return Response.json(
      { message: "Checkout could not start. Please try again." },
      { status: 502 },
    );
  }
}
