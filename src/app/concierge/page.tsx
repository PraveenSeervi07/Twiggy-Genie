import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { ConciergeWorkspace } from "@/components/concierge/concierge-workspace";
import { EditorialPageBanner } from "@/components/layout/editorial-page-banner";
import { ALLERGEN_LABELS, DIETARY_LABELS } from "@/lib/domain/catalog";
import { getCurrentUser } from "@/server/auth/session";
import { getAiMode } from "@/server/env";
import {
  getConversationWithMessages,
  listConversations,
} from "@/server/services/conversation-service";
import { getUserPreferences } from "@/server/services/preferences-service";

export const metadata: Metadata = {
  title: "Concierge",
};

export const dynamic = "force-dynamic";

export default async function ConciergePage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/auth/sign-in?returnTo=/concierge");
  }

  const [prefs, conversations] = await Promise.all([
    getUserPreferences(user.id),
    listConversations(user.id),
  ]);

  const firstConv = conversations[0];
  const initialDetail = firstConv
    ? await getConversationWithMessages(user.id, firstConv.id)
    : null;

  const dietText =
    DIETARY_LABELS[prefs.dietaryPreference] ?? prefs.dietaryPreference;
  const allergenText =
    prefs.allergenExclusions.length > 0
      ? prefs.allergenExclusions
          .map((a) => ALLERGEN_LABELS[a] ?? a)
          .join(", ")
      : "None excluded";

  return (
    <div className="w-full">
      <EditorialPageBanner
        eyebrow="Dual-Mode AI · Multi-Step Agent Planning"
        title={
          <>
            Your personal{" "}
            <em className="font-normal italic text-accent-saffron">food concierge</em>
          </>
        }
        description="Ask multi-constraint dining questions. Every recommendation, tool call, and cart preview runs deterministically under your saved safety profile."
        tone="forest"
        rightSlot={
          <div className="rounded-2xl border border-white/15 bg-black/25 px-4 py-3 text-xs text-ink-inverse-muted">
            <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-accent-saffron">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Active guardrail
            </p>
            <p className="mt-1 font-medium text-white">{dietText}</p>
            <p className="text-[11px]">Allergens: {allergenText}</p>
          </div>
        }
      />

      <section className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
        <ConciergeWorkspace
          configuredMode={getAiMode()}
          dietaryLabel={dietText}
          excludedAllergens={prefs.allergenExclusions.map(
            (a) => ALLERGEN_LABELS[a] ?? a,
          )}
          initialConversations={conversations}
          initialConversationId={initialDetail?.id ?? null}
          initialMessages={initialDetail?.messages ?? []}
        />
      </section>
    </div>
  );
}
