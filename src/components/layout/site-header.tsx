import * as React from "react";
import Link from "next/link";
import { ShoppingBag, Sparkles } from "lucide-react";
import { ThemeSwitcher } from "@/components/theme/theme-switcher";
import { buttonVariants } from "@/components/ui/button";
import { MobileNav } from "./mobile-nav";

export interface NavLink {
  href: string;
  label: string;
}

export const NAV_LINKS: readonly NavLink[] = [
  { href: "/discover", label: "Discover" },
  { href: "/atlas", label: "Regional Atlas" },
  { href: "/compare", label: "Compare" },
  { href: "/optimizer", label: "Optimizer" },
  { href: "/concierge", label: "Concierge" },
  { href: "/groups", label: "Groups" },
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
    <header className="glass-nav sticky top-0 z-40">
      <div className="mx-auto flex h-[4.5rem] w-full max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="group inline-flex shrink-0 items-center gap-2.5 rounded-md py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary"
        >
          <span
            aria-hidden="true"
            className="glass-pill inline-flex h-9 w-9 items-center justify-center rounded-full text-accent-primary transition-transform duration-200 group-hover:rotate-6 group-hover:scale-105"
          >
            <Sparkles className="h-4 w-4 text-accent-coral" />
          </span>
          <span className="flex flex-col leading-none">
            <span className="font-display text-xl font-medium tracking-[-0.025em] text-ink-primary">
              Twiggy Genie
            </span>
            <span className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.2em] text-accent-saffron">
              Culinary Intelligence
            </span>
          </span>
        </Link>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-0.5 lg:flex"
        >
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="editorial-nav-link inline-flex min-h-10 items-center px-2.5 text-[13px] font-medium tracking-[-0.005em] text-ink-secondary transition-colors hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <ThemeSwitcher responsiveLabels />

          {user ? (
            <>
              <Link
                href="/cart"
                aria-label={`Cart (${cartCount} item${cartCount === 1 ? "" : "s"})`}
                className="glass-pill inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-xs font-mono font-medium text-ink-primary transition-colors hover:border-accent-primary/60 hover:text-accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary"
              >
                <ShoppingBag className="h-3.5 w-3.5 text-accent-coral" aria-hidden="true" />
                <span>{cartCount}</span>
              </Link>
              <Link
                href="/preferences"
                className="glass-pill inline-flex min-h-10 max-w-40 items-center gap-2 rounded-full pl-1.5 pr-3 text-[13px] font-medium text-ink-primary transition-colors hover:border-accent-primary/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary"
              >
                <span
                  aria-hidden="true"
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent-primary text-xs font-semibold text-[var(--theme-on-accent)]"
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
                Start safely
              </Link>
            </>
          )}
        </div>

        <MobileNav
          links={NAV_LINKS}
          user={user}
          cartCount={cartCount}
          signOutSlot={signOutSlot}
        />
      </div>
    </header>
  );
}
