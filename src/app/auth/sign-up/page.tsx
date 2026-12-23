import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { AuthForm } from "@/components/auth/auth-form";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { sanitizeReturnTo } from "@/lib/security/redirect";
import { getCurrentUser } from "@/server/auth/session";

export const metadata: Metadata = {
  title: "Create account",
};

export const dynamic = "force-dynamic";

interface SignUpPageProps {
  searchParams: Promise<{ returnTo?: string | string[] }>;
}

export default async function SignUpPage({ searchParams }: SignUpPageProps) {
  const params = await searchParams;
  const rawReturnTo = Array.isArray(params.returnTo)
    ? params.returnTo[0]
    : params.returnTo;
  const sanitized = rawReturnTo
    ? sanitizeReturnTo(rawReturnTo, "/preferences")
    : undefined;

  const user = await getCurrentUser();
  if (user) {
    redirect(sanitized ?? "/preferences");
  }

  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-4 py-12 sm:px-6 lg:grid lg:grid-cols-12 lg:items-center lg:gap-12 lg:px-8 lg:py-20">
      <div className="space-y-5 lg:col-span-6">
        <p className="inline-flex items-center gap-2 rounded-full border border-border-hairline bg-surface-subtle px-3.5 py-1 text-xs font-medium tracking-wide text-ink-secondary">
          <ShieldCheck className="h-3.5 w-3.5 text-accent-primary" aria-hidden="true" />
          <span>Safety-first culinary concierge</span>
        </p>
        <h1 className="font-display text-4xl font-medium leading-[1.1] tracking-[-0.03em] text-ink-primary sm:text-5xl">
          Set your table once. Eat safely everywhere.
        </h1>
        <p className="max-w-md text-base leading-relaxed text-ink-secondary">
          Create a local account to configure your dietary classification and
          allergen guardrails. After registration, you will head straight to
          your preferences profile.
        </p>
      </div>

      <div className="lg:col-span-6">
        <Card>
          <CardHeader>
            <CardTitle>Create account</CardTitle>
            <CardDescription>
              Passphrases are hashed with scrypt and random salt. Zero third-party
              tracking.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <AuthForm mode="sign-up" returnTo={sanitized} />
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
