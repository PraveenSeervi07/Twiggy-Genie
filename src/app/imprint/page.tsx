import type { Metadata } from "next";
import Link from "next/link";
import { EditorialPageBanner } from "@/components/layout/editorial-page-banner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Imprint & Data Provenance",
};

export default function ImprintPage() {
  return (
    <div className="w-full">
      <EditorialPageBanner
        eyebrow="Governance, Provenance & Architecture"
        title="Imprint &amp; Transparency Notice"
        description="Official project disclosure, deterministic food-safety scope, and environment persistence documentation for Twiggy Genie."
        tone="linen"
        maxWidth="max-w-5xl"
      />

      <section className="mx-auto grid w-full max-w-5xl gap-6 px-4 py-10 sm:px-6 md:grid-cols-2 lg:px-8 lg:py-12">
        <Card>
          <CardHeader>
            <CardTitle>Project &amp; Purpose</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm leading-relaxed text-ink-secondary">
            <p>
              <strong className="text-ink-primary">Twiggy Genie</strong> is an
              independent AI-powered food discovery and safety concierge built
              for the <strong className="text-ink-primary">India AI Open</strong>{" "}
              competition. It is not affiliated with any commercial food
              delivery platform.
            </p>
            <p>
              All 18 kitchens across Bengaluru, Mumbai, Delhi, Hyderabad,
              Chennai, and Pune are curated seeded dataset entries stored in
              Prisma and validated deterministically on the server.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Safety &amp; Allergen Disclaimer</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm leading-relaxed text-ink-secondary">
            <p>
              Dietary hierarchies (Jain, Veg, Eggetarian, Non-veg), allergen
              exclusions, and contradiction checks are enforced deterministically
              before dishes reach search, concierge recommendations, cart, or
              MCP tools.
            </p>
            <p>
              The <strong className="text-ink-primary">Food Transparency Score</strong>{" "}
              measures metadata completeness only—never allergen safety or
              medical fitness. Unknown allergens are surfaced explicitly for
              human verification.
            </p>
          </CardContent>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>Persistence &amp; Runtime Modes</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm leading-relaxed text-ink-secondary">
            <p>
              By default, local development uses SQLite via{" "}
              <code className="font-mono text-xs text-ink-primary">DATABASE_URL=&quot;file:./dev.db&quot;</code>.
              In ephemeral serverless runtimes (such as Vercel without an external
              database configured), write operations (registration, login sessions,
              carts, and orders) require provisioning a hosted persistent database
              plus matching{" "}
              <code className="font-mono text-xs text-ink-primary">APP_ORIGIN</code>{" "}
              and optional{" "}
              <code className="font-mono text-xs text-ink-primary">GEMINI_API_KEY</code>.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/discover"
                className={buttonVariants({ variant: "primary", size: "sm" })}
              >
                Explore Discover
              </Link>
              <Link
                href="/reliability"
                className={buttonVariants({ variant: "secondary", size: "sm" })}
              >
                View 30-Case Reliability Suite
              </Link>
            </div>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
