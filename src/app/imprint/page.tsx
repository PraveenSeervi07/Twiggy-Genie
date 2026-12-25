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
        description="Official project disclosure, deterministic food-safety scope, and PostgreSQL persistence documentation for Twiggy Genie."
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
              Kitchen and dish entries across Bengaluru, Mumbai, Delhi,
              Hyderabad, Chennai, and Pune are curated seeded dataset records
              stored in PostgreSQL via Prisma and validated deterministically on
              the server.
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

        <Card className="glass-panel md:col-span-2">
          <CardHeader>
            <CardTitle>Persistence &amp; Runtime Modes</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm leading-relaxed text-ink-secondary">
            <p>
              Twiggy Genie uses PostgreSQL via Prisma (<code className="font-mono text-xs text-accent-saffron">DATABASE_URL</code>{" "}
              for pooled runtime traffic and{" "}
              <code className="font-mono text-xs text-accent-saffron">DIRECT_URL</code>{" "}
              for schema migrations), alongside{" "}
              <code className="font-mono text-xs text-accent-saffron">APP_ORIGIN</code>{" "}
              for same-origin CSRF enforcement and optional{" "}
              <code className="font-mono text-xs text-accent-saffron">GEMINI_API_KEY</code>{" "}
              for live Gemini streaming (automatically falling back to
              deterministic local concierge tools when absent or unavailable).
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/discover"
                className={buttonVariants({ variant: "primary", size: "sm" })}
              >
                Explore Discover
              </Link>
              <Link
                href="/atlas"
                className={buttonVariants({ variant: "secondary", size: "sm" })}
              >
                Open Regional Atlas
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
