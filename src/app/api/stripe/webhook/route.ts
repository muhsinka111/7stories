import Stripe from "stripe";
import { pool } from "@/lib/movies";
import { recordReceipt } from "@/lib/stripeReceipts";
import { getCreditPack } from "@/lib/credits";
import { paymentLinks } from "@/lib/checkout";

export async function POST(req: Request) {
  if (!process.env.STRIPE_WEBHOOK_SECRET)
    return new Response(null, { status: 503 });
  let event: Stripe.Event;
  try {
    event = Stripe.webhooks.constructEvent(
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
    if (s.payment_link) {
      const id =
        typeof s.payment_link === "string" ? s.payment_link : s.payment_link.id;
      const links = paymentLinks();
      const pack = getCreditPack(s.metadata?.pack || "");
      // Smartseek also handles other products. Only our three live links qualify.
      if (
        s.metadata?.application !== "7stories" ||
        !s.livemode ||
        !event.livemode ||
        s.payment_status !== "paid"
      )
        return Response.json({ received: true });
      const email = s.customer_details?.email;
      const currency = s.currency_conversion?.source_currency ?? s.currency;
      const total = s.currency_conversion?.amount_total ?? s.amount_total;
      if (
        !pack ||
        links?.[pack.key]?.id !== id ||
        s.mode !== "payment" ||
        currency !== "usd" ||
        total !== pack.usd * 100 ||
        !email
      ) {
        console.error("7Stories payment needs reconciliation", s.id);
        return new Response(null, { status: 503 });
      }
      await recordReceipt(s.id, email, pack);
      return Response.json({ received: true });
    }
    if (
      process.env.STRIPE_SECRET_KEY &&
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
