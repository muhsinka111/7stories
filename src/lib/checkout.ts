import { CREDIT_PACKS } from "./credits";
type PaymentLink = { id: string; url: string };
export function paymentLinks(): Record<string, PaymentLink> | null {
  try {
    const links = JSON.parse(process.env.STRIPE_PAYMENT_LINKS || "{}");
    const ids = new Set<string>();
    for (const pack of CREDIT_PACKS) {
      const link = links[pack.key];
      if (
        !link ||
        !/^plink_[A-Za-z0-9]+$/.test(link.id) ||
        ids.has(link.id) ||
        !/^https:\/\/buy\.stripe\.com\/[A-Za-z0-9_-]+$/.test(link.url)
      )
        return null;
      ids.add(link.id);
    }
    return links;
  } catch {
    return null;
  }
}
export function checkoutEnabled() {
  return Boolean(
    process.env.STRIPE_WEBHOOK_SECRET &&
    (paymentLinks() || process.env.STRIPE_SECRET_KEY),
  );
}
