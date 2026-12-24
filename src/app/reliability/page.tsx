import Link from "next/link";
import { getCurrentUser } from "@/server/auth/session";
import { ReliabilityDashboardClient } from "@/components/reliability/reliability-dashboard-client";

export const dynamic = "force-dynamic";

export default async function ReliabilityPage() {
  const user = await getCurrentUser();

  return (
    <main className="mx-auto w-full max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <header className="space-y-2 border-b border-border-hairline pb-6">
        <p className="font-mono text-xs uppercase tracking-[0.14em] text-accent-primary">
          Explainability &amp; Reliability
        </p>
        <h1 className="font-display text-3xl font-medium tracking-tight text-ink-primary sm:text-4xl">
          Evaluation, Transparency &amp; Agent Reliability
        </h1>
        <p className="max-w-2xl text-sm text-ink-secondary">
          Inspect deterministic evaluation runs, recommendation scoring rules, and your recent
          agent activity timeline.
        </p>
      </header>

      {!user ? (
        <div className="rounded-2xl border border-border-hairline bg-surface-card p-6 text-sm text-ink-secondary">
          Please{" "}
          <Link href="/auth/sign-in?returnTo=/reliability" className="font-medium text-accent-primary underline">
            sign in
          </Link>{" "}
          to run evaluations and view your reliability dashboard.
        </div>
      ) : (
        <ReliabilityDashboardClient />
      )}
    </main>
  );
}
