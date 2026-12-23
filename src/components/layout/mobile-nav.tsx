"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { NavLink, SiteHeaderUser } from "./site-header";

export interface MobileNavProps {
  links: readonly NavLink[];
  user?: SiteHeaderUser | null;
  signOutSlot?: React.ReactNode;
}

export function MobileNav({ links, user = null, signOutSlot }: MobileNavProps) {
  const [open, setOpen] = React.useState(false);
  const pathname = usePathname();
  const drawerId = React.useId();
  const toggleRef = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => {
    setOpen(false);
  }, [pathname]);

  React.useEffect(() => {
    if (!open) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const closeMenu = React.useCallback(() => {
    setOpen(false);
  }, []);

  const displayName = user ? user.name?.trim() || user.email : null;
  const avatarInitial = displayName ? displayName.charAt(0).toUpperCase() : "?";

  return (
    <div className="md:hidden">
      <button
        ref={toggleRef}
        type="button"
        aria-expanded={open}
        aria-controls={drawerId}
        aria-label={open ? "Close navigation menu" : "Open navigation menu"}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-border-hairline bg-surface-card text-ink-primary transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary"
      >
        {open ? (
          <X className="h-5 w-5" aria-hidden="true" />
        ) : (
          <Menu className="h-5 w-5" aria-hidden="true" />
        )}
      </button>

      {open ? (
        <>
          <div
            aria-hidden="true"
            onClick={closeMenu}
            className="fixed inset-x-0 top-16 bottom-0 z-30 bg-ink-primary/20 backdrop-blur-[1px]"
          />
          <nav
            id={drawerId}
            aria-label="Mobile navigation"
            className="fixed inset-x-0 top-16 z-40 border-b border-border-hairline bg-surface-canvas px-4 pb-6 pt-3 shadow-lg"
          >
            <ul className="flex flex-col gap-1">
              {links.map((link) => {
                const isActive =
                  link.href === "/"
                    ? pathname === "/"
                    : pathname === link.href || pathname.startsWith(`${link.href}/`);
                return (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      onClick={closeMenu}
                      aria-current={isActive ? "page" : undefined}
                      className={cn(
                        "flex min-h-11 items-center rounded-xl px-3.5 text-base font-medium transition-colors",
                        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary",
                        isActive
                          ? "bg-surface-subtle text-accent-primary"
                          : "text-ink-primary hover:bg-surface-subtle",
                      )}
                    >
                      {link.label}
                    </Link>
                  </li>
                );
              })}
            </ul>

            <div className="mt-4 border-t border-border-hairline pt-4">
              {user ? (
                <div className="flex flex-col gap-3">
                  <Link
                    href="/preferences"
                    onClick={closeMenu}
                    aria-current={pathname === "/preferences" ? "page" : undefined}
                    className="flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-medium text-ink-primary transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary"
                  >
                    <span
                      aria-hidden="true"
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-primary text-xs font-semibold text-white"
                    >
                      {avatarInitial}
                    </span>
                    <span className="min-w-0 truncate">{displayName}</span>
                  </Link>
                  {signOutSlot ? <div className="px-3.5">{signOutSlot}</div> : null}
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  <Link
                    href="/auth/sign-in"
                    onClick={closeMenu}
                    className={buttonVariants({
                      variant: "secondary",
                      size: "md",
                      className: "w-full justify-center",
                    })}
                  >
                    Sign in
                  </Link>
                  <Link
                    href="/auth/sign-up"
                    onClick={closeMenu}
                    className={buttonVariants({
                      variant: "primary",
                      size: "md",
                      className: "w-full justify-center",
                    })}
                  >
                    Get started
                  </Link>
                </div>
              )}
            </div>
          </nav>
        </>
      ) : null}
    </div>
  );
}
