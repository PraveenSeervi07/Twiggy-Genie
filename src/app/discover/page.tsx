import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/layout/placeholder-page";

export const metadata: Metadata = {
  title: "Discover",
};

export default function DiscoverPage() {
  return (
    <PlaceholderPage
      phaseLabel="Scheduled for Phase 2"
      title="Multi-City Catalog & Discovery"
      description="Explore curated, provenance-labeled restaurants and dishes across Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, and Pune with deterministic dietary and allergen filtering."
      highlights={[
        "City switcher covering all six mandatory Indian cities",
        "Keyword, cuisine, locality, rating, prep-time, and INR budget filters",
        "Dietary hierarchy enforcement (Jain ⊂ Veg ⊂ Eggetarian ⊂ Non-veg)",
        "Excluded allergen filters with explicit unknown-declaration cautions",
      ]}
      actions={[
        { href: "/preferences", label: "Preferences preview", variant: "secondary" },
        { href: "/auth/sign-in", label: "Sign in", variant: "primary" },
      ]}
    />
  );
}
