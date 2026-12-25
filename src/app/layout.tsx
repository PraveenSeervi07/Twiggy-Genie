import type { Metadata } from "next";
import { Fraunces, Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { CustomCursor } from "@/components/layout/custom-cursor";
import { LogoutButton } from "@/components/auth/logout-button";
import { getCurrentUser } from "@/server/auth/session";
import { getCart } from "@/server/services/cart-service";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Twiggy Genie — Culinary AI Concierge",
    template: "%s | Twiggy Genie",
  },
  description:
    "An independent, safety-first AI food ordering concierge for Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, and Pune — built for the India AI Open.",
};

export const dynamic = "force-dynamic";

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let user = null;
  let cartCount = 0;
  try {
    user = await getCurrentUser();
    if (user) {
      cartCount = (await getCart(user.id)).itemCount;
    }
  } catch {
    user = null;
    cartCount = 0;
  }

  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${plusJakartaSans.variable} ${jetbrainsMono.variable}`}
    >
      <body className="flex min-h-screen flex-col bg-surface-canvas font-sans text-ink-primary antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-full focus:bg-accent-primary focus:px-5 focus:py-2.5 focus:text-sm focus:font-medium focus:text-white focus:shadow-lg focus:outline-2 focus:outline-offset-2 focus:outline-accent-warm"
        >
          Skip to main content
        </a>
        <SiteHeader
          user={
            user
              ? {
                  name: user.name,
                  email: user.email,
                  isDemoUser: user.isDemoUser,
                }
              : null
          }
          cartCount={cartCount}
          signOutSlot={user ? <LogoutButton /> : null}
        />
        <main id="main-content" className="min-w-0 flex-1 overflow-x-clip">
          {children}
        </main>
        <SiteFooter />
        <CustomCursor />
      </body>
    </html>
  );
}
