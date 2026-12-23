import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldCheck, Info } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getCurrentUser } from "@/server/auth/session";

export const metadata: Metadata = {
  title: "Preferences",
};

export const dynamic = "force-dynamic";

const DIETARY_LABELS: Record<string, string> = {
  veg: "Vegetarian",
  jain: "Jain",
  eggetarian: "Eggetarian",
  non_veg: "Non-vegetarian",
};

export default async function PreferencesPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/auth/sign-in?returnTo=/preferences");
  }

  const dietaryLabel =
    DIETARY_LABELS[user.dietaryPreference] ?? user.dietaryPreference;

  return (
    <section className="mx-auto w-full max-w-4xl space-y-8 px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div className="space-y-3">
        <p className="inline-flex items-center gap-2 rounded-full border border-border-hairline bg-surface-subtle px-3.5 py-1 text-xs font-medium text-ink-secondary">
          <ShieldCheck className="h-3.5 w-3.5 text-accent-primary" aria-hidden="true" />
          <span>Protected account profile</span>
        </p>
        <h1 className="font-display text-4xl font-medium tracking-[-0.03em] text-ink-primary sm:text-[2.75rem]">
          Dietary &amp; Safety Preferences
        </h1>
        <p className="max-w-2xl text-base leading-relaxed text-ink-secondary">
          Your authenticated account is active. Dietary classification, allergen
          exclusions, and default city controls will be editable here in Phase 2.
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2.5">
            <CardTitle>{user.name}</CardTitle>
            {user.isDemoUser ? (
              <span className="inline-flex items-center rounded-full border border-accent-warm/30 bg-safety-warn-bg px-2.5 py-0.5 text-xs font-medium text-safety-warn">
                Demo account
              </span>
            ) : null}
          </div>
          <CardDescription className="font-mono text-xs sm:text-sm">
            {user.email}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <dl className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-border-hairline bg-surface-canvas px-4 py-3.5">
              <dt className="text-xs font-medium uppercase tracking-wider text-ink-secondary">
                Default dietary preference
              </dt>
              <dd className="mt-1 font-display text-lg font-medium text-ink-primary">
                {dietaryLabel}
              </dd>
            </div>
            <div className="rounded-xl border border-border-hairline bg-surface-canvas px-4 py-3.5">
              <dt className="text-xs font-medium uppercase tracking-wider text-ink-secondary">
                Default city
              </dt>
              <dd className="mt-1 font-display text-lg font-medium text-ink-primary">
                {user.defaultCity ?? "Not set yet"}
              </dd>
            </div>
          </dl>

          <div className="flex items-start gap-3 rounded-xl border border-border-hairline bg-surface-subtle/70 px-4 py-3.5 text-sm leading-relaxed text-ink-secondary">
            <Info
              className="mt-0.5 h-4 w-4 shrink-0 text-accent-primary"
              aria-hidden="true"
            />
            <p>
              <strong className="font-medium text-ink-primary">
                Scheduled for Phase 2:
              </strong>{" "}
              Full editing for dietary profile (Veg, Jain, Eggetarian, Non-veg),
              excluded allergen checklists, and default city selection across
              Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, and Pune.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/discover"
              className={buttonVariants({ variant: "primary", size: "md" })}
            >
              Explore discover roadmap
            </Link>
            <Link
              href="/concierge"
              className={buttonVariants({ variant: "secondary", size: "md" })}
            >
              Concierge roadmap
            </Link>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
