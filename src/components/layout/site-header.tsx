import * as React from "react";
import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { MobileNav } from "./mobile-nav";

export interface NavLink {
  href: string;
  label: string;
}

export const NAV_LINKS: readonly NavLink[] = [
  { href: "/discover", label: "Discover" },
  { href: "/compare", label: "Compare" },
  { href: "/optimizer", label: "Optimizer" },
  { href: "/concierge", label: "Concierge" },
  { href: "/reliability", label: "Reliability" },
  { href: "/orders", label: "Orders" },
  { href: "/developers", label: "Developers" },
] as const;

export interface SiteHeaderUser {
  name?: string | null;
  email: string;
  isDemoUser?: boolean;
}

export interface SiteHeaderProps {
  user?: SiteHeaderUser | null;
  cartCount?: number;
  signOutSlot?: React.ReactNode;
}

export function SiteHeader({
  user = null,
  cartCount = 0,
  signOutSlot,
}: SiteHeaderProps) {
  const displayName = user ? user.name?.trim() || user.email : null;
  const avatarInitial = displayName ? displayName.charAt(0).toUpperCase() : "?";

  return (
    <header className="sticky top-0 z-40 border-b border-border-hairline bg-surface-canvas/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-md py-1 font-display text-xl font-medium tracking-[-0.02em] text-ink-primary transition-colors hover:text-accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary sm:text-[1.375rem]"
        >
          <span>Twiggy Genie</span>
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 rounded-full bg-accent-warm"
          />
        </Link>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-1 md:flex"
        >
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="inline-flex min-h-10 items-center rounded-full px-3.5 text-sm font-medium text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          {user ? (
            <>
              <Link
                href="/cart"
                aria-label={`Cart (${cartCount} item${cartCount === 1 ? "" : "s"})`}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border-hairline bg-surface-card px-3 text-xs font-mono font-medium text-ink-primary transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary"
              >
                <ShoppingBag className="h-3.5 w-3.5 text-accent-primary" aria-hidden="true" />
                <span>Cart ({cartCount})</span>
              </Link>
              <Link
                href="/preferences"
                className="inline-flex min-h-10 max-w-52 items-center gap-2 rounded-full border border-border-hairline bg-surface-card pl-1.5 pr-3.5 text-sm font-medium text-ink-primary transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary"
              >
                <span
                  aria-hidden="true"
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent-primary text-xs font-semibold text-white"
                >
                  {avatarInitial}
                </span>
                <span className="truncate">{displayName}</span>
              </Link>
              {signOutSlot}
            </>
          ) : (
            <>
              <Link
                href="/auth/sign-in"
                className={buttonVariants({ variant: "ghost", size: "sm" })}
              >
                Sign in
              </Link>
              <Link
                href="/auth/sign-up"
                className={buttonVariants({ variant: "primary", size: "sm" })}
              >
                Get started
              </Link>
            </>
          )}
        </div>

        <MobileNav links={NAV_LINKS} user={user} signOutSlot={signOutSlot} />
      </div>
    </header>
  );
}
