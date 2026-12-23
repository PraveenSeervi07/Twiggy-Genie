import Link from "next/link";
import { buttonVariants, type ButtonVariant } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export interface PlaceholderAction {
  href: string;
  label: string;
  variant?: ButtonVariant;
}

export interface PlaceholderPageProps {
  phaseLabel: string;
  title: string;
  description: string;
  highlights?: readonly string[];
  actions?: readonly PlaceholderAction[];
}

export function PlaceholderPage({
  phaseLabel,
  title,
  description,
  highlights,
  actions = [
    { href: "/", label: "Back to home", variant: "secondary" },
    { href: "/auth/sign-in", label: "Sign in", variant: "primary" },
  ],
}: PlaceholderPageProps) {
  return (
    <section className="mx-auto w-full max-w-4xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
      <div className="mb-8 space-y-4">
        <p className="inline-flex items-center gap-2 rounded-full border border-border-hairline bg-surface-subtle px-3.5 py-1 font-mono text-xs font-medium uppercase tracking-wider text-accent-primary">
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 rounded-full bg-accent-warm"
          />
          {phaseLabel}
        </p>
        <h1 className="font-display text-4xl font-medium tracking-[-0.03em] text-ink-primary sm:text-5xl">
          {title}
        </h1>
        <p className="max-w-2xl text-base leading-relaxed text-ink-secondary sm:text-lg">
          {description}
        </p>
      </div>

      <Card>
        <CardHeader className="border-b border-border-hairline">
          <CardTitle className="text-xl">Planned scope</CardTitle>
          <CardDescription>
            This route shell is wired in Phase 1 so navigation works cleanly
            with zero dead links while each vertical slice is delivered.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6 pt-6">
          {highlights && highlights.length > 0 ? (
            <ul className="grid gap-3 sm:grid-cols-2">
              {highlights.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2.5 rounded-xl border border-border-hairline bg-surface-canvas px-4 py-3 text-sm text-ink-primary"
                >
                  <span
                    aria-hidden="true"
                    className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent-primary"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          ) : null}

          {actions.length > 0 ? (
            <div className="flex flex-wrap items-center gap-3">
              {actions.map((action) => (
                <Link
                  key={`${action.href}-${action.label}`}
                  href={action.href}
                  className={buttonVariants({
                    variant: action.variant ?? "secondary",
                    size: "md",
                  })}
                >
                  {action.label}
                </Link>
              ))}
            </div>
          ) : null}
        </CardContent>
      </Card>
    </section>
  );
}
