import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { EditorialPageBanner } from "@/components/layout/editorial-page-banner";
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
    <div className="w-full">
      <EditorialPageBanner
        eyebrow="Server-Enforced Safety Profile"
        title="Dietary & Safety Preferences"
        description="Saved preferences apply automatically across restaurant discovery, menus, comparisons, budget optimization, concierge, and MCP."
        tone="linen"
        maxWidth="max-w-4xl"
        rightSlot={
          <Link
            href="/discover"
            className={buttonVariants({ variant: "secondary", size: "sm" })}
          >
            Go to discovery
          </Link>
        }
      />

      <section className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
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
    </div>
  );
}
