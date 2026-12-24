import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  alternates:{canonical:"/privacy"}, title: "Privacy Policy | 7Stories",
  description: "How 7Stories collects, uses and protects your account details, stories and the photos you upload to make movies." };

export default function PrivacyPage() {
  return (
    <main className="min-h-screen px-6 py-16">
      <div className="max-w-2xl mx-auto">
        <Link href="/" className="text-sm text-[--muted] hover:text-[--ink]">← Back to 7stories</Link>
        <h1 className="text-3xl font-black tracking-tight mt-8 mb-6">Privacy Policy</h1>
        <div className="space-y-4 text-sm text-[--muted] leading-relaxed">
          <p><strong className="text-[--ink]">1. What we collect.</strong> Account details (email and a provider identifier if you use Google or Apple), stories you create, documents and photos you upload for generation, and basic usage data.</p>
          <p><strong className="text-[--ink]">2. How we use it.</strong> To provide generation features, save your library, improve the product, and (with your consent) send product updates.</p>
          <p><strong className="text-[--ink]">3. Third parties.</strong> OpenAI handles optional writing and image requests. Alibaba Cloud&apos;s video generation service processes movie requests, including selected photos and sound. Google and Apple authenticate you when you choose those options. Resend delivers email codes. If you connect a social account, our posting partner manages the connection. When you post, our posting partner receives the video, caption and destination accounts for delivery to the platforms you choose. Stripe handles online payments when enabled.</p>
          <p><strong className="text-[--ink]">4. Data storage.</strong> Data is stored securely (Supabase/Postgres). We keep your content only as long as your account exists.</p>
          <p><strong className="text-[--ink]">5. Analytics.</strong> We may use privacy-respecting analytics (e.g. Plausible) to understand usage. You can opt out via browser settings.</p>
          <p><strong className="text-[--ink]">6. Your rights.</strong> You can access, correct, export, or delete your data by contacting us or deleting your account.</p>
          <p><strong className="text-[--ink]">7. Contact.</strong> For privacy questions, contact support at the email listed on the site.</p>
          <p className="text-[--muted]/70">Last updated December 2026.</p>
        </div>
      </div>
    </main>
  );
}
