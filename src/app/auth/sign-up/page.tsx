import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { ShieldCheck, Sprout } from "lucide-react";
import { AuthForm } from "@/components/auth/auth-form";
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
    <div className="grid min-h-[calc(100vh-4.5rem)] lg:grid-cols-12">
      <div className="blueprint-surface-dark relative hidden flex-col justify-between overflow-hidden bg-surface-aubergine p-12 text-white lg:col-span-6 lg:flex">
        <Image
          src="/images/restaurants/mylapore-annam-house.jpg"
          alt="Mylapore Annam House heritage brass thali spread"
          fill
          sizes="50vw"
          className="object-cover opacity-30"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-surface-aubergine via-surface-aubergine/75 to-surface-aubergine/55"
        />
        <div className="relative z-10 inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-accent-saffron">
          <Sprout className="h-4 w-4 text-accent-coral" aria-hidden="true" />
          <span>Safety-First Culinary Concierge</span>
        </div>
        <div className="relative z-10 max-w-md space-y-4">
          <h1 className="font-display text-5xl font-medium leading-[1.06] tracking-[-0.03em] text-white">
            Set your table once. Eat safely everywhere.
          </h1>
          <p className="text-sm leading-relaxed text-ink-inverse-muted">
            Configure your dietary classification and allergen exclusions right
            after sign-up—they apply automatically across discovery, concierge,
            cart, and MCP.
          </p>
        </div>
        <p className="relative z-10 font-mono text-[11px] text-ink-inverse-muted/80">
          scrypt password hashing · Server-enforced dietary guardrails
        </p>
      </div>

      <div className="flex items-center justify-center bg-surface-canvas px-4 py-12 sm:px-8 lg:col-span-6">
        <div className="w-full max-w-md space-y-6">
          <div className="space-y-2 lg:hidden">
            <p className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-accent-terracotta">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Safety-first onboarding
            </p>
            <h1 className="font-display text-4xl font-medium tracking-[-0.03em] text-ink-primary">
              Create your account.
            </h1>
          </div>

          <div className="rounded-3xl border border-border-hairline bg-surface-card p-6 shadow-[0_1px_2px_rgba(26,24,21,0.04),0_16px_40px_-20px_rgba(18,44,34,0.14)] sm:p-8">
            <div className="mb-6 space-y-1">
              <h2 className="font-display text-2xl font-medium text-ink-primary">
                Create account
              </h2>
              <p className="text-xs text-ink-secondary">
                Next step: configure your dietary and allergen profile.
              </p>
            </div>
            <AuthForm mode="sign-up" returnTo={sanitized} />
          </div>
        </div>
      </div>
    </div>
  );
}
