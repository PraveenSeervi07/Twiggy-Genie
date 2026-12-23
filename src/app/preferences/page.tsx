import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { PreferencesForm } from "@/components/preferences/preferences-form";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getCurrentUser } from "@/server/auth/session";
import { getUserPreferences } from "@/server/services/preferences-service";

export const metadata: Metadata = {
  title: "Preferences",
};

export const dynamic = "force-dynamic";

export default async function PreferencesPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/auth/sign-in?returnTo=/preferences");
  }

  const preferences = await getUserPreferences(user.id);

  return (
    <section className="mx-auto w-full max-w-4xl space-y-8 px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-3">
          <p className="inline-flex items-center gap-2 rounded-full border border-border-hairline bg-surface-subtle px-3.5 py-1 text-xs font-medium text-ink-secondary">
            <ShieldCheck className="h-3.5 w-3.5 text-accent-primary" aria-hidden="true" />
            <span>Server-enforced safety profile</span>
          </p>
          <h1 className="font-display text-4xl font-medium tracking-[-0.03em] text-ink-primary sm:text-[2.75rem]">
            Dietary &amp; Safety Preferences
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-ink-secondary">
            Saved preferences apply automatically across restaurant discovery,
            menus, and future cart &amp; MCP checks.
          </p>
        </div>

        <Link
          href="/discover"
          className={buttonVariants({ variant: "secondary", size: "sm" })}
        >
          Go to discovery
        </Link>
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
        <CardContent>
          <PreferencesForm initialPreferences={preferences} />
        </CardContent>
      </Card>
    </section>
  );
}
