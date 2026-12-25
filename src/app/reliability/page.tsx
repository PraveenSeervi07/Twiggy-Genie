import Link from "next/link";
import { EditorialPageBanner } from "@/components/layout/editorial-page-banner";
import { ReliabilityDashboardClient } from "@/components/reliability/reliability-dashboard-client";
import { buttonVariants } from "@/components/ui/button";
import { getCurrentUser } from "@/server/auth/session";

export const dynamic = "force-dynamic";

export default async function ReliabilityPage() {
  const user = await getCurrentUser();

  return (
    <div className="w-full">
      <EditorialPageBanner
        eyebrow="Explainability & Reliability"
        title={
          <>
            Evaluation, transparency &amp;{" "}
            <em className="font-normal italic text-accent-saffron">agent trust</em>
          </>
        }
        description="Inspect deterministic 30-case evaluation runs, grounded scoring rules, and your live agent activity timeline."
        tone="forest"
        maxWidth="max-w-6xl"
      />

      <section className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
        {!user ? (
          <div className="rounded-3xl border border-border-hairline bg-surface-card p-8 text-center">
            <h2 className="font-display text-2xl font-medium text-ink-primary">
              Sign in to inspect reliability runs
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-ink-secondary">
              Evaluation runs and your agent activity timeline are isolated per
              authenticated user.
            </p>
            <Link
              href="/auth/sign-in?returnTo=/reliability"
              className={`${buttonVariants({ variant: "primary", size: "md" })} mt-5`}
            >
              Sign in
            </Link>
          </div>
        ) : (
          <ReliabilityDashboardClient />
        )}
      </section>
    </div>
  );
}
