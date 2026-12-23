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
  title: "Sign in",
};

export const dynamic = "force-dynamic";

interface SignInPageProps {
  searchParams: Promise<{ returnTo?: string | string[] }>;
}

export default async function SignInPage({ searchParams }: SignInPageProps) {
  const params = await searchParams;
  const rawReturnTo = Array.isArray(params.returnTo)
    ? params.returnTo[0]
    : params.returnTo;
  const sanitized = rawReturnTo
    ? sanitizeReturnTo(rawReturnTo, "/discover")
    : undefined;

  const user = await getCurrentUser();
  if (user) {
    redirect(sanitized ?? "/discover");
  }

  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-4 py-12 sm:px-6 lg:grid lg:grid-cols-12 lg:items-center lg:gap-12 lg:px-8 lg:py-20">
      <div className="space-y-5 lg:col-span-6">
        <p className="inline-flex items-center gap-2 rounded-full border border-border-hairline bg-surface-subtle px-3.5 py-1 text-xs font-medium tracking-wide text-ink-secondary">
          <ShieldCheck className="h-3.5 w-3.5 text-accent-primary" aria-hidden="true" />
          <span>Secure local session</span>
        </p>
        <h1 className="font-display text-4xl font-medium leading-[1.1] tracking-[-0.03em] text-ink-primary sm:text-5xl">
          Welcome back to the table.
        </h1>
        <p className="max-w-md text-base leading-relaxed text-ink-secondary">
          Sign in to access your saved dietary profile, allergen exclusions,
          cart previews, and order history across six Indian cities.
        </p>
      </div>

      <div className="lg:col-span-6">
        <Card>
          <CardHeader>
            <CardTitle>Sign in</CardTitle>
            <CardDescription>
              Sessions are stored as SHA-256 hashes in SQLite with HttpOnly
              cookies.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <AuthForm mode="sign-in" returnTo={sanitized} />
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
