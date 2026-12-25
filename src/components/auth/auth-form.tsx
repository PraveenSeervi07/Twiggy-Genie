"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2 } from "lucide-react";
import { VenomButton } from "@/components/effects/venom-button";
import { Input } from "@/components/ui/input";

export interface AuthFormProps {
  mode: "sign-in" | "sign-up";
  returnTo?: string;
}

interface ApiErrorShape {
  error?: {
    code?: string;
    message?: string;
    details?: {
      fields?: Array<{ field: string; message: string }>;
    };
  };
  data?: {
    redirectTo?: string;
  };
}

export function AuthForm({ mode, returnTo }: AuthFormProps) {
  const router = useRouter();
  const isSignUp = mode === "sign-up";

  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const nextFieldErrors: Record<string, string> = {};
    if (isSignUp && name.trim().length < 2) {
      nextFieldErrors.name = "Name must be at least 2 characters.";
    }
    if (!email.trim() || !email.includes("@")) {
      nextFieldErrors.email = "Enter a valid email address.";
    }
    if (isSignUp && password.length < 10) {
      nextFieldErrors.password = "Passphrase must be at least 10 characters.";
    } else if (!isSignUp && password.length === 0) {
      nextFieldErrors.password = "Enter your passphrase.";
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = isSignUp
        ? "/api/v1/auth/register"
        : "/api/v1/auth/login";

      const payload: Record<string, string> = {
        email: email.trim(),
        password,
      };
      if (isSignUp) {
        payload.name = name.trim();
      }
      if (returnTo) {
        payload.returnTo = returnTo;
      }

      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const body = (await response.json().catch(() => ({}))) as ApiErrorShape;

      if (!response.ok) {
        const fields = body.error?.details?.fields;
        if (Array.isArray(fields) && fields.length > 0) {
          const mapped: Record<string, string> = {};
          for (const item of fields) {
            if (item.field && item.message && !mapped[item.field]) {
              mapped[item.field] = item.message;
            }
          }
          setFieldErrors(mapped);
        }
        setFormError(
          body.error?.message ??
            (isSignUp
              ? "Unable to create your account. Please try again."
              : "Unable to sign in. Please check your credentials."),
        );
        return;
      }

      const destination =
        body.data?.redirectTo ?? (isSignUp ? "/preferences" : "/discover");
      router.push(destination);
      router.refresh();
    } catch {
      setFormError("Network error. Please verify the server is running and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {returnTo ? <input type="hidden" name="returnTo" value={returnTo} /> : null}

      {formError ? (
        <div
          role="alert"
          aria-live="polite"
          className="flex items-start gap-2.5 rounded-xl border border-safety-block/30 bg-safety-block-bg px-4 py-3 text-sm text-safety-block"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      ) : null}

      {isSignUp ? (
        <Input
          label="Full name"
          name="name"
          type="text"
          autoComplete="name"
          required
          placeholder="Aarav Mehta"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={fieldErrors.name}
          disabled={submitting}
        />
      ) : null}

      <Input
        label="Email address"
        name="email"
        type="email"
        autoComplete="email"
        required
        placeholder="you@example.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        error={fieldErrors.email}
        disabled={submitting}
      />

      <div className="relative">
        <Input
          label="Passphrase"
          name="password"
          type={showPassword ? "text" : "password"}
          autoComplete={isSignUp ? "new-password" : "current-password"}
          required
          placeholder={isSignUp ? "At least 10 characters" : "Enter your passphrase"}
          hint={
            isSignUp
              ? "Passphrases of 10+ characters work best. Stored using scrypt with a unique random salt."
              : undefined
          }
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fieldErrors.password}
          disabled={submitting}
          className="pr-11"
        />
        <button
          type="button"
          onClick={() => setShowPassword((prev) => !prev)}
          aria-label={showPassword ? "Hide password" : "Show password"}
          aria-pressed={showPassword}
          className="absolute right-2.5 top-[34px] inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-coral"
        >
          {showPassword ? (
            <EyeOff className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Eye className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>

      <VenomButton
        type="submit"
        variant="saffron"
        disabled={submitting}
        className="w-full"
      >
        {submitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Submitting…</span>
          </>
        ) : (
          <>
            <span>{isSignUp ? "Create account" : "Sign in"}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </>
        )}
      </VenomButton>

      <p className="text-center text-sm text-ink-secondary">
        {isSignUp ? (
          <>
            Already have an account?{" "}
            <Link
              href={
                returnTo
                  ? `/auth/sign-in?returnTo=${encodeURIComponent(returnTo)}`
                  : "/auth/sign-in"
              }
              className="font-medium text-accent-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary"
            >
              Sign in
            </Link>
          </>
        ) : (
          <>
            New to Twiggy Genie?{" "}
            <Link
              href={
                returnTo
                  ? `/auth/sign-up?returnTo=${encodeURIComponent(returnTo)}`
                  : "/auth/sign-up"
              }
              className="font-medium text-accent-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary"
            >
              Create an account
            </Link>
          </>
        )}
      </p>

      <div className="rounded-xl border border-border-hairline bg-surface-subtle/60 px-4 py-3 text-xs leading-relaxed text-ink-secondary">
        Create your own account above, or configure{" "}
        <code className="font-mono text-ink-primary">DEMO_USER_EMAIL</code> and{" "}
        <code className="font-mono text-ink-primary">DEMO_USER_PASSWORD</code> in
        your environment before running{" "}
        <code className="font-mono text-ink-primary">npm run db:seed</code>.
      </div>
    </form>
  );
}
