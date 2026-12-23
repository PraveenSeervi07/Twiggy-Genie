import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/layout/placeholder-page";

export const metadata: Metadata = {
  title: "Preferences",
};

export default function PreferencesPage() {
  return (
    <PlaceholderPage
      phaseLabel="Scheduled for Phases 1 & 2"
      title="Dietary & Safety Preferences"
      description="Manage your default city, dietary classification, excluded allergens, and INR budget preferences. Session-protected account details land in Phase 1 Wave 3; full safety profile editing lands in Phase 2."
      highlights={[
        "Session-authenticated account view wired in Plan 01-04",
        "Default city selector across all six mandatory Indian cities",
        "Saved dietary profile (Veg, Jain, Eggetarian, Non-veg)",
        "Excluded allergen checklist enforced across discovery & cart",
      ]}
      actions={[
        { href: "/discover", label: "Discovery roadmap", variant: "secondary" },
        { href: "/auth/sign-in", label: "Sign in", variant: "primary" },
      ]}
    />
  );
}
