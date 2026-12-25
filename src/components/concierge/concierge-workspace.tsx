"use client";

import * as React from "react";
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Loader2,
  MessageSquarePlus,
  Send,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { AiMode } from "@/server/env";
import type { ConciergeCard, ConciergeSseEvent, ToolTraceEntry } from "@/server/ai/orchestrator";
import type { TaskPlanDto } from "@/server/ai/plan-coordinator";
import { applyPlanSseEvent } from "@/lib/concierge/plan-events";
import type {
  ConciergeMessageDto,
  ConversationSummaryDto,
} from "@/server/services/conversation-service";
import { AgentPlanCard } from "./agent-plan-card";
import { ConciergeCardView } from "./concierge-cards";
import { GenieAsciiPulse } from "@/components/effects/genie-ascii-pulse";
import { GenieParticleOrb } from "@/components/effects/genie-particle-orb";
import { FoodMemoryPanel } from "./food-memory-panel";
import { ActivityTimelinePanel } from "./activity-timeline-panel";
import { VoiceInputControl } from "./voice-input-control";

const QUICK_PROMPTS = [
  "Find me a Jain dinner under ₹450 in Bengaluru without peanuts",
  "Yaar 350 ke andar koi achha veg dosa suggest karo in Bengaluru",
  "Actually budget 500 kar do",
  "What is currently in my cart?",
  "Preview my order",
] as const;

interface UiMessage {
  id: string;
  role: "user" | "assistant" | "system_notice";
  content: string;
  mode: string | null;
  toolTrace: ToolTraceEntry[];
  cards: ConciergeCard[];
  plan?: TaskPlanDto;
}

export interface ConciergeWorkspaceProps {
  configuredMode: AiMode;
  dietaryLabel: string;
  excludedAllergens: string[];
  initialConversations: ConversationSummaryDto[];
  initialConversationId: string | null;
  initialMessages: ConciergeMessageDto[];
}

function ToolTraceAccordion({
  trace,
  live = false,
}: {
  trace: ToolTraceEntry[];
  live?: boolean;
}) {
  const [open, setOpen] = React.useState(live);
  React.useEffect(() => {
    if (live) setOpen(true);
  }, [live]);

  if (trace.length === 0) return null;

  return (
    <div className="mt-2.5 border-t border-border-hairline pt-2">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-ink-secondary hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary"
      >
        <Wrench className="h-3 w-3" aria-hidden="true" />
        <span>
          {trace.length} tool call{trace.length === 1 ? "" : "s"}{" "}
          {trace.some((t) => t.status === "running") ? "(running…)" : "executed"}
        </span>
        {open ? (
          <ChevronUp className="h-3 w-3" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-3 w-3" aria-hidden="true" />
        )}
      </button>

      {open ? (
        <ul className="mt-2 space-y-1.5 rounded-lg border border-border-hairline bg-surface-subtle/60 p-2.5 font-mono text-[11px] text-ink-secondary">
          {trace.map((entry, idx) => {
            const isRunning = entry.status === "running";
            return (
              <li
                key={entry.callId ?? `${entry.toolName}-${idx}`}
                className="flex flex-wrap items-center gap-x-2 gap-y-0.5"
              >
                {isRunning ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-accent-warm">
                    <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                    {entry.toolName}
                  </span>
                ) : (
                  <span
                    className={
                      entry.ok
                        ? "font-semibold text-accent-primary"
                        : "font-semibold text-safety-block"
                    }
                  >
                    {entry.ok ? "✓" : "✕"} {entry.toolName}
                  </span>
                )}
                {!isRunning ? <span>({entry.latencyMs}ms)</span> : null}
                {entry.replayed ? <span className="text-accent-warm">[replayed]</span> : null}
                {entry.sanitizedArgs && Object.keys(entry.sanitizedArgs).length > 0 ? (
                  <span className="truncate rounded bg-surface-canvas px-1.5 py-0.5 text-[10px] text-ink-secondary">
                    {JSON.stringify(entry.sanitizedArgs).slice(0, 72)}
                  </span>
                ) : null}
                <span className="text-ink-secondary">{entry.summary}</span>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

export function ConciergeWorkspace({
  configuredMode,
  dietaryLabel,
  excludedAllergens,
  initialConversations,
  initialConversationId,
  initialMessages,
}: ConciergeWorkspaceProps) {
  const [conversations, setConversations] =
    React.useState<ConversationSummaryDto[]>(initialConversations);
  const [conversationId, setConversationId] = React.useState<string | null>(
    initialConversationId,
  );
  const [messages, setMessages] = React.useState<UiMessage[]>(
    initialMessages.map((m) => ({
      id: m.id,
      role: m.role,
      content: m.content,
      mode: m.mode,
      toolTrace: (m.toolTrace as ToolTraceEntry[]) ?? [],
      cards: (m.cards as ConciergeCard[]) ?? [],
    })),
  );
  const [input, setInput] = React.useState("");
  const [activeMode, setActiveMode] = React.useState<AiMode>(configuredMode);
  const [streaming, setStreaming] = React.useState(false);
  const [statusText, setStatusText] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [lastSubmittedPrompt, setLastSubmittedPrompt] = React.useState<string | null>(null);
  const [panelRefreshKey, setPanelRefreshKey] = React.useState(0);
  const endRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, statusText]);

  async function refreshConversations() {
    const res = await fetch("/api/v1/concierge/conversations");
    if (!res.ok) return;
    const json = (await res.json()) as {
      data?: { conversations?: ConversationSummaryDto[] };
    };
    if (json.data?.conversations) {
      setConversations(json.data.conversations);
    }
  }

  async function loadConversation(id: string) {
    setError(null);
    const res = await fetch(`/api/v1/concierge/conversations/${id}`);
    if (!res.ok) {
      setError("Unable to load conversation.");
      return;
    }
    const json = (await res.json()) as {
      data?: {
        conversation?: { id: string; messages: ConciergeMessageDto[] };
      };
    };
    if (json.data?.conversation) {
      setConversationId(json.data.conversation.id);
      setMessages(
        json.data.conversation.messages.map((m) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          mode: m.mode,
          toolTrace: (m.toolTrace as ToolTraceEntry[]) ?? [],
          cards: (m.cards as ConciergeCard[]) ?? [],
        })),
      );
    }
  }

  function startNewChat() {
    setConversationId(null);
    setMessages([]);
    setError(null);
    setStatusText(null);
  }

  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || streaming) return;

    setStreaming(true);
    setError(null);
    setStatusText("Connecting to concierge…");
    setLastSubmittedPrompt(trimmed);
    setInput("");

    const userMsgId = `local-user-${Date.now()}`;
    const assistantMsgId = `local-assistant-${Date.now()}`;
    const idempotencyKey =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `turn-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    setMessages((prev) => [
      ...prev,
      {
        id: userMsgId,
        role: "user",
        content: trimmed,
        mode: null,
        toolTrace: [],
        cards: [],
      },
      {
        id: assistantMsgId,
        role: "assistant",
        content: "",
        mode: activeMode,
        toolTrace: [],
        cards: [],
      },
    ]);

    try {
      const res = await fetch("/api/v1/concierge/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(conversationId ? { conversationId } : {}),
          message: trimmed,
          idempotencyKey,
        }),
      });

      if (!res.ok || !res.body) {
        const body = (await res.json().catch(() => ({}))) as {
          error?: { message?: string };
        };
        setError(body.error?.message ?? "Unable to reach concierge.");
        setMessages((prev) => prev.filter((m) => m.id !== assistantMsgId));
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const frames = buffer.split("\n\n");
        buffer = frames.pop() ?? "";

        for (const frame of frames) {
          const line = frame
            .split("\n")
            .find((l) => l.startsWith("data: "));
          if (!line) continue;

          const parsed = JSON.parse(line.slice(6)) as
            | ConciergeSseEvent
            | { type: "meta"; conversationId: string };

          if (parsed.type === "meta") {
            setConversationId(parsed.conversationId);
          } else if (parsed.type === "status") {
            setStatusText(parsed.text);
            setActiveMode(parsed.mode);
          } else if (
            parsed.type === "plan_created" ||
            parsed.type === "plan_step_update" ||
            parsed.type === "plan_completed"
          ) {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? { ...m, plan: applyPlanSseEvent(m.plan, parsed) }
                  : m,
              ),
            );
          } else if (parsed.type === "token") {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? { ...m, content: m.content + parsed.text }
                  : m,
              ),
            );
          } else if (parsed.type === "tool_call_started") {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? {
                      ...m,
                      toolTrace: [
                        ...m.toolTrace,
                        {
                          callId: parsed.callId,
                          toolName: parsed.toolName,
                          ok: true,
                          status: "running",
                          sanitizedArgs: parsed.sanitizedArgs,
                          latencyMs: 0,
                          summary: "Executing…",
                        },
                      ],
                    }
                  : m,
              ),
            );
          } else if (parsed.type === "tool_result") {
            setMessages((prev) =>
              prev.map((m) => {
                if (m.id !== assistantMsgId) return m;
                const existingIdx = parsed.callId
                  ? m.toolTrace.findIndex((t) => t.callId === parsed.callId)
                  : -1;
                const nextTrace =
                  existingIdx >= 0
                    ? m.toolTrace.map((t, i) => (i === existingIdx ? parsed.trace : t))
                    : [...m.toolTrace, parsed.trace];
                return {
                  ...m,
                  toolTrace: nextTrace,
                  cards: parsed.card ? [...m.cards, parsed.card] : m.cards,
                };
              }),
            );
          } else if (parsed.type === "notice") {
            setStatusText(parsed.text);
          } else if (parsed.type === "error") {
            setError(parsed.message);
          } else if (parsed.type === "done") {
            setActiveMode(parsed.mode);
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? {
                      ...m,
                      mode: parsed.mode,
                      content: parsed.content || m.content,
                      toolTrace: parsed.toolTrace,
                      cards: parsed.cards,
                      plan: applyPlanSseEvent(m.plan, parsed),
                    }
                  : m,
              ),
            );
          }
        }
      }

      await refreshConversations();
      setPanelRefreshKey((prev) => prev + 1);
    } catch {
      setError("Stream connection failed. Please try again.");
    } finally {
      setStreaming(false);
      setStatusText(null);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Sidebar: Conversations */}
      <aside className="space-y-4 lg:col-span-3">
        <Card className="glass-panel p-4">
          <Button
            variant="primary"
            size="sm"
            className="w-full"
            onClick={startNewChat}
          >
            <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
            <span>New conversation</span>
          </Button>

          <div className="mt-4 space-y-1.5">
            <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
              Recent threads
            </p>
            {conversations.length === 0 ? (
              <p className="px-2 py-2 text-xs text-ink-secondary">
                No conversations yet.
              </p>
            ) : (
              <ul className="max-h-72 space-y-1 overflow-y-auto">
                {conversations.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => loadConversation(c.id)}
                      className={`w-full truncate rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                        c.id === conversationId
                          ? "bg-accent-primary/15 font-medium text-accent-primary"
                          : "text-ink-secondary hover:bg-surface-subtle/75 hover:text-ink-primary"
                      }`}
                    >
                      {c.title}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>

        <Card className="glass-panel space-y-2 p-4 text-xs text-ink-secondary">
          <p className="flex items-center gap-1.5 font-semibold text-ink-primary">
            <ShieldCheck className="h-3.5 w-3.5 text-accent-primary" aria-hidden="true" />
            <span>Enforced Safety Profile</span>
          </p>
          <p>
            Diet: <strong className="text-ink-primary">{dietaryLabel}</strong>
          </p>
          <p>
            Excluded:{" "}
            <strong className="text-ink-primary">
              {excludedAllergens.length > 0
                ? excludedAllergens.join(", ")
                : "None"}
            </strong>
          </p>
          <p className="text-[11px]">
            High-value (&gt;₹2,000) orders always require human-only step-up
            verification in /cart.
          </p>
        </Card>
      </aside>

      {/* Main Concierge Canvas */}
      <div className="flex flex-col gap-4 lg:col-span-9">
        <div className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3">
          <GenieAsciiPulse active={streaming} />
          <span
            data-testid="ai-mode-badge"
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-medium ${
              activeMode === "gemini"
                ? "border-accent-primary/40 bg-accent-primary/12 text-accent-primary"
                : "border-accent-warm/40 bg-safety-warn-bg text-safety-warn"
            }`}
          >
            {activeMode === "gemini"
              ? "Mode: gemini (@google/genai)"
              : "Mode: local_fallback (offline deterministic)"}
          </span>
        </div>

        <Card className="flex min-h-[28rem] flex-col p-4 sm:p-6">
          <div
            aria-live="polite"
            className="flex-1 space-y-5 overflow-y-auto pb-4"
          >
            {messages.length === 0 ? (
              <div className="space-y-5 py-8 text-center">
                <GenieParticleOrb active={streaming} />
                <h2 className="font-display text-2xl font-medium text-ink-primary sm:text-3xl">
                  What are you craving today?
                </h2>
                <p className="mx-auto max-w-lg text-sm text-ink-secondary">
                  Ask across Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, and
                  Pune. Every recommendation uses grounded Smart Meal Match
                  scoring and deterministic dietary/allergen guardrails.
                </p>
                <div className="flex flex-wrap justify-center gap-2 pt-2">
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => sendMessage(prompt)}
                      className="glass-pill rounded-full px-3.5 py-2 text-xs font-medium text-ink-primary transition-colors hover:border-accent-primary/55 hover:text-accent-primary"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={
                    msg.role === "user"
                      ? "ml-auto max-w-[85%] rounded-2xl bg-accent-primary px-4 py-3 text-sm font-medium text-[var(--theme-on-accent)] shadow-[0_10px_28px_-12px_rgba(201,82,43,0.35)]"
                      : "glass-card max-w-full rounded-2xl p-4 text-sm text-ink-primary"
                  }
                >
                  {msg.role === "assistant" && msg.mode ? (
                    <p className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-ink-secondary">
                      {msg.mode}
                    </p>
                  ) : null}
                  <p className="whitespace-pre-wrap leading-relaxed">
                    {msg.content || (streaming ? "…" : "")}
                  </p>
                  {msg.role === "assistant" && msg.plan ? (
                    <AgentPlanCard plan={msg.plan} />
                  ) : null}
                  {msg.cards.map((card, idx) => (
                    <ConciergeCardView key={idx} card={card} />
                  ))}
                  {msg.role === "assistant" ? (
                    <ToolTraceAccordion
                      trace={msg.toolTrace}
                      live={streaming && msg.id === messages[messages.length - 1]?.id}
                    />
                  ) : null}
                </div>
              ))
            )}

            {statusText ? (
              <p className="flex items-center gap-2 font-mono text-xs text-accent-primary">
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>{statusText}</span>
              </p>
            ) : null}

            {error ? (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-safety-block/30 bg-safety-block-bg px-4 py-3 text-xs text-safety-block"
              >
                <span className="flex items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </span>
                {lastSubmittedPrompt && !streaming ? (
                  <button
                    type="button"
                    onClick={() => void sendMessage(lastSubmittedPrompt)}
                    className="rounded-full border border-safety-block/40 px-3 py-1 font-mono text-[11px] font-semibold hover:bg-safety-block/15"
                  >
                    Retry message
                  </button>
                ) : null}
              </div>
            ) : null}
            <div ref={endRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(input);
            }}
            className="space-y-2.5 border-t border-border-hairline pt-4"
          >
            <div className="flex flex-wrap items-end gap-2.5">
              <div className="min-w-[200px] flex-1">
                <label htmlFor="concierge-input" className="sr-only">
                  Ask Twiggy Genie concierge
                </label>
                <input
                  id="concierge-input"
                  type="text"
                  maxLength={1000}
                  placeholder="Ask in English, Hinglish, or हिन्दी — e.g. 300 ke andar veg dosa..."
                  value={input}
                  disabled={streaming}
                  onChange={(e) => setInput(e.target.value)}
                  className="min-h-11 w-full rounded-xl border border-border-hairline bg-surface-canvas px-4 text-sm text-ink-primary placeholder:text-ink-secondary/75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary"
                />
              </div>
              <VoiceInputControl
                disabled={streaming}
                onTranscriptChange={(text) => setInput(text)}
              />
              <Button
                type="submit"
                variant="primary"
                size="md"
                disabled={streaming || !input.trim()}
              >
                {streaming ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="h-4 w-4" aria-hidden="true" />
                )}
                <span className="hidden sm:inline">Send</span>
              </Button>
            </div>
          </form>
        </Card>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <FoodMemoryPanel refreshKey={panelRefreshKey} />
          <ActivityTimelinePanel refreshKey={panelRefreshKey} />
        </div>
      </div>
    </div>
  );
}
