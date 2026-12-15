# 7Stories production setup

Configure these server variables in Railway on the web service. Redeploy after changing them. Keep credentials out of chat, logs, source control and NEXT_PUBLIC variables.

## Email and login

Set RESEND_API_KEY and EMAIL_FROM with a sender on a Resend verified domain. The existing internal GoTrue signup flow issues a restricted session. The app requires proof of mailbox ownership even for previous signups since GoTrue auto-confirms them. Existing owners can download paid renders while waiting. The app never uses GoTrue auto-confirmation as proof. Keep the current private database and Supabase REST configuration. The prestart migration creates the verification and publishing tables.

Test signup with a mailbox you control. Send a code and verify it within ten minutes. Check that a wrong code and a replay fail. Verify that a signed-out visit to a template returns there after login. Check that unverified generation and enhancement return 401.

## Publishing

Set SITE_URL to the exact HTTPS origin serving the app. Set ZERNIO_API_KEY for a workspace that allows separate profiles for customers. Allow the redirect to SITE_URL/dashboard?tab=publish. Configure the four networks and check provider profile limits and fees. Use Facebook Pages and Instagram professional accounts. X is called twitter in the API. Users must complete provider consent and page selection. Connecting does not post.

Test with a private YouTube upload after consent. The app accepts MP4 up to 75 MiB, subject to network format, duration and size limits. Review each destination’s response and check the account before retrying any uncertain result. Disconnect the test account. Browser file sharing depends on device support.

## Payments

Production uses Stripe Payment Links. Set STRIPE_WEBHOOK_SECRET and STRIPE_PAYMENT_LINKS on the web service. The latter is a JSON object keyed by pack_small, pack_medium and pack_large, with an id and url for each live link. Each link must carry application=7stories and the matching pack metadata. Configure one-time card purchases with quantities fixed at one. Prices must match src/lib/credits.ts. Stripe Checkout Sessions with STRIPE_SECRET_KEY remain an alternative when payment links are absent.

Send checkout.session.completed, checkout.session.async_payment_succeeded, checkout.session.async_payment_failed and checkout.session.expired to /api/stripe/webhook. Reconcile paid links against seven.stripe_receipts by checkout ID. A null applied_at indicates a payment awaiting email verification. Replay the signed event through Stripe for retry. Never manually regrant a paid session. Refunds and disputes require manual review.
