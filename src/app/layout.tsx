import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Fraunces, Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { CustomCursor } from "@/components/layout/custom-cursor";
import { FloatingConciergePill } from "@/components/layout/floating-concierge-pill";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { LogoutButton } from "@/components/auth/logout-button";
import {
  parseThemePreference,
  THEME_COOKIE_NAME,
  THEME_INIT_SCRIPT,
} from "@/lib/theme/theme";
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
  let initialThemePreference = parseThemePreference(undefined);
  try {
    const cookieStore = await cookies();
    initialThemePreference = parseThemePreference(
      cookieStore.get(THEME_COOKIE_NAME)?.value,
    );
  } catch {
    initialThemePreference = "system";
  }

  const ssrResolvedTheme =
    initialThemePreference === "light" ? "light" : "dark";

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
      data-theme={ssrResolvedTheme}
      data-theme-pref={initialThemePreference}
      suppressHydrationWarning
      className={`${fraunces.variable} ${plusJakartaSans.variable} ${jetbrainsMono.variable}${
        ssrResolvedTheme === "dark" ? " dark" : ""
      }`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="flex min-h-screen flex-col bg-surface-canvas font-sans text-ink-primary antialiased">
        <ThemeProvider initialPreference={initialThemePreference}>
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-full focus:bg-accent-primary focus:px-5 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-[var(--theme-on-accent)] focus:shadow-lg focus:outline-2 focus:outline-offset-2 focus:outline-accent-coral"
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
          <FloatingConciergePill />
          <CustomCursor />
        </ThemeProvider>
      </body>
    </html>
  );
}
