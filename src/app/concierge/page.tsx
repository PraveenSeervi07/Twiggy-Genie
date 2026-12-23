import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ConciergeWorkspace } from "@/components/concierge/concierge-workspace";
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

  return (
    <section className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
      <div className="space-y-2">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-accent-warm">
          Dual-Mode AI · Grounded Smart Meal Match
        </p>
        <h1 className="font-display text-4xl font-medium tracking-[-0.03em] text-ink-primary sm:text-[2.75rem]">
          Culinary AI Concierge
        </h1>
      </div>

      <ConciergeWorkspace
        configuredMode={getAiMode()}
        dietaryLabel={DIETARY_LABELS[prefs.dietaryPreference] ?? prefs.dietaryPreference}
        excludedAllergens={prefs.allergenExclusions.map((a) => ALLERGEN_LABELS[a] ?? a)}
        initialConversations={conversations}
        initialConversationId={initialDetail?.id ?? null}
        initialMessages={initialDetail?.messages ?? []}
      />
    </section>
  );
}
