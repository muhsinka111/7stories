import Stripe from "stripe";
import { pool } from "@/lib/movies";
import { checkoutEnabled } from "@/lib/checkout";

export async function POST(req: Request) {
  if (!checkoutEnabled()) return new Response(null, { status: 503 });
  let event: Stripe.Event;
  try {
    event = new Stripe(process.env.STRIPE_SECRET_KEY!).webhooks.constructEvent(
      await req.text(),
      req.headers.get("stripe-signature") || "",
      process.env.STRIPE_WEBHOOK_SECRET!,
    );
  } catch {
    return new Response(null, { status: 400 });
  }
  if (
    event.type === "checkout.session.expired" ||
    event.type === "checkout.session.async_payment_failed"
  ) {
    await pool.query(
      "update seven.purchases set status=$1 where checkout_id=$2 and status='checkout'",
      [
        event.type.endsWith("expired") ? "expired" : "failed",
        event.data.object.id,
      ],
    );
  }
  if (
    event.type === "checkout.session.completed" ||
    event.type === "checkout.session.async_payment_succeeded"
  ) {
    const s = event.data.object;
    if (
      s.mode === "payment" &&
      s.payment_status === "paid" &&
      s.currency === "usd" &&
      s.metadata?.order &&
      s.metadata.account
    ) {
      // The transition and credit grant are one statement. Stripe can retry an event safely.
      await pool.query(
        `with paid as (
 update seven.purchases set status='paid'
 where id=$1 and user_id=$2 and checkout_id=$3 and amount_usd*100=$4 and status='checkout'
 returning user_id,credits
 ) update seven.profiles p set credits=p.credits+paid.credits from paid where p.id=paid.user_id`,
        [s.metadata.order, s.metadata.account, s.id, s.amount_total],
      );
    }
  }
  return Response.json({ received: true });
}
