import type { Metadata } from "next";
import Link from "next/link";
import { Lock, ShieldCheck, TerminalSquare } from "lucide-react";
import { EditorialPageBanner } from "@/components/layout/editorial-page-banner";
import { buttonVariants } from "@/components/ui/button";
import { MCP_CORE_TOOL_NAMES, TOOL_METADATA } from "@/server/ai/tool-contracts";
import { DETERMINISTIC_EVAL_CASES } from "@/server/services/eval-service";

export const metadata: Metadata = {
  title: "Developers",
};

export default function DevelopersPage() {
  return (
    <div className="w-full">
      <EditorialPageBanner
        eyebrow="Remote MCP · Streamable HTTP"
        title={
          <>
            Developer &amp;{" "}
            <em className="font-normal italic text-accent-saffron">MCP Protocol</em>{" "}
            Console
          </>
        }
        description="Connect external AI agents to Twiggy Genie over stateless Streamable HTTP at /api/mcp using SHA-256 hashed Bearer tokens."
        tone="forest"
        rightSlot={
          <Link
            href="/reliability"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-accent-saffron px-5 py-2.5 text-sm font-semibold text-surface-aubergine transition-colors hover:bg-[#E7B83E]"
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            Reliability &amp; {DETERMINISTIC_EVAL_CASES.length} Evals
          </Link>
        }
      />

      <section className="mx-auto w-full max-w-7xl space-y-12 px-4 py-12 sm:px-6 lg:px-10">
        {/* Connection Quickstart */}
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-3xl border border-border-hairline bg-surface-card p-6 sm:p-8 lg:col-span-7">
            <p className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-accent-terracotta">
              <TerminalSquare className="h-3.5 w-3.5" aria-hidden="true" />
              Endpoint &amp; Authentication
            </p>
            <h2 className="font-display text-2xl font-medium text-ink-primary">
              Stateless Streamable HTTP Transport
            </h2>
            <p className="text-sm leading-relaxed text-ink-secondary">
              Every MCP call authenticates with a personal Bearer token stored as
              a SHA-256 hash in SQLite (<code>McpApiToken</code>). All tool calls reuse the
              exact same domain services, dietary/allergen guardrails, and
              confirmation gates as the web UI.
            </p>
            <pre className="overflow-x-auto rounded-2xl border border-[#3E263E] bg-surface-aubergine p-4 font-mono text-xs leading-relaxed text-accent-saffron">
{`POST /api/mcp
Authorization: Bearer <your_tg_mcp_token>
Content-Type: application/json
Accept: application/json, text/event-stream

{ "jsonrpc": "2.0", "id": 1, "method": "tools/list" }`}
            </pre>
          </div>

          <div className="flex flex-col justify-between gap-6 rounded-3xl border border-border-hairline bg-surface-sage/55 p-6 sm:p-8 lg:col-span-5">
            <div className="space-y-3">
              <p className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-surface-forest">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                Enforced Safety Boundary
              </p>
              <h2 className="font-display text-2xl font-medium text-ink-primary">
                Zero Autonomous High-Value Approval
              </h2>
              <p className="text-sm leading-relaxed text-ink-secondary">
                <code>confirm_high_value</code> is strictly excluded from both AI and MCP
                tool allowlists. Orders strictly above ₹2,000 always require
                explicit human step-up confirmation in <code>/cart</code>.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/concierge"
                className={buttonVariants({ variant: "primary", size: "sm" })}
              >
                Open Concierge
              </Link>
              <Link
                href="/reliability"
                className={buttonVariants({ variant: "secondary", size: "sm" })}
              >
                Run Evaluation Suite
              </Link>
            </div>
          </div>
        </div>

        {/* Exact 8 MCP Tools */}
        <div className="space-y-4">
          <div className="border-b border-border-hairline pb-3">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-accent-olive">
              Tool Contract Inventory
            </p>
            <h2 className="mt-1 font-display text-3xl font-medium text-ink-primary">
              {MCP_CORE_TOOL_NAMES.length} Registered MCP Tools
            </h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {MCP_CORE_TOOL_NAMES.map((toolName) => {
              const meta = TOOL_METADATA[toolName];
              return (
                <div
                  key={toolName}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-border-hairline bg-surface-card p-5"
                >
                  <div className="space-y-1.5">
                    <p className="font-mono text-xs font-semibold text-surface-forest">
                      {toolName}
                    </p>
                    <p className="text-xs leading-relaxed text-ink-secondary">
                      {meta.description}
                    </p>
                  </div>
                  <span
                    className={`w-fit rounded-full px-2 py-0.5 font-mono text-[10px] uppercase ${
                      meta.mutating
                        ? "bg-safety-warn-bg text-safety-warn"
                        : "bg-surface-sage text-surface-forest"
                    }`}
                  >
                    {meta.mutating ? "Mutating" : "Read-only"}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
