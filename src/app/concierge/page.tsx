import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/layout/placeholder-page";

export const metadata: Metadata = {
  title: "Concierge",
};

export default function ConciergePage() {
  return (
    <PlaceholderPage
      phaseLabel="Scheduled for Phase 4"
      title="Conversational AI Concierge"
      description="Collaborate with a grounded, dual-mode culinary concierge (Gemini API with a clearly labeled deterministic local fallback) to discover dishes, inspect safety details, and preview orders."
      highlights={[
        "Visible active AI mode indicator (gemini vs local_fallback)",
        "Smart Meal Match scoring with plain-language dietary & budget reasons",
        "Structured dish, comparison, and Order Preview ledger cards inline",
        "Server-enforced prompt-injection containment & confirmation gates",
      ]}
      actions={[
        { href: "/discover", label: "Discovery roadmap", variant: "secondary" },
        { href: "/auth/sign-in", label: "Sign in", variant: "primary" },
      ]}
    />
  );
}
