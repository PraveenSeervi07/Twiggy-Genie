import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/layout/placeholder-page";

export const metadata: Metadata = {
  title: "Developers",
};

export default function DevelopersPage() {
  return (
    <PlaceholderPage
      phaseLabel="Scheduled for Phases 6 & 7"
      title="Remote MCP Server, Bearer Tokens & Evaluation Console"
      description="Connect external MCP clients to Twiggy Genie over stateless Streamable HTTP, manage hashed personal Bearer tokens, and inspect deterministic evaluation suite runs."
      highlights={[
        "Stateless Streamable HTTP endpoint at /api/mcp with 8 typed tools",
        "Personal Bearer tokens shown once in plaintext, stored hashed",
        "Deterministic evaluation API covering ≥25 intents across 6 cities",
        "Pass/fail assertion logs, latency tracking, and AI mode reporting",
      ]}
      actions={[
        { href: "/", label: "Back to home", variant: "secondary" },
        { href: "/auth/sign-in", label: "Sign in", variant: "primary" },
      ]}
    />
  );
}
