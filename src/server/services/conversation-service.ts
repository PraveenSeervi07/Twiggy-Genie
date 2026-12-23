import { prisma } from "@/server/db";
import { AppError } from "@/server/errors";
import { redactForTrace, redactObjectForTrace } from "@/server/ai/prompt-safety";

export interface ConversationSummaryDto {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
}

export interface ConciergeMessageDto {
  id: string;
  role: "user" | "assistant" | "system_notice";
  content: string;
  mode: string | null;
  toolTrace: unknown[];
  cards: unknown[];
  createdAt: string;
}

export interface ConversationDetailDto {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: ConciergeMessageDto[];
}

function safeParseArray(raw: string | null): unknown[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function listConversations(
  userId: string,
): Promise<ConversationSummaryDto[]> {
  const rows = await prisma.conversation.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    take: 30,
    include: {
      _count: { select: { messages: true } },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    messageCount: row._count.messages,
  }));
}

export async function createConversation(
  userId: string,
  title?: string,
): Promise<ConversationSummaryDto> {
  const safeTitle = title?.trim().slice(0, 80) || "New Food Concierge Chat";
  const created = await prisma.conversation.create({
    data: {
      userId,
      title: safeTitle,
    },
  });

  return {
    id: created.id,
    title: created.title,
    createdAt: created.createdAt.toISOString(),
    updatedAt: created.updatedAt.toISOString(),
    messageCount: 0,
  };
}

export async function getConversationWithMessages(
  userId: string,
  conversationId: string,
): Promise<ConversationDetailDto> {
  const row = await prisma.conversation.findFirst({
    where: { id: conversationId, userId },
    include: {
      messages: {
        orderBy: { createdAt: "asc" },
        take: 100,
      },
    },
  });

  if (!row) {
    throw new AppError("NOT_FOUND", 404, "Conversation not found.");
  }

  return {
    id: row.id,
    title: row.title,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    messages: row.messages.map((m) => ({
      id: m.id,
      role: m.role as ConciergeMessageDto["role"],
      content: m.content,
      mode: m.mode,
      toolTrace: safeParseArray(m.toolTraceJson),
      cards: safeParseArray(m.cardsJson),
      createdAt: m.createdAt.toISOString(),
    })),
  };
}

export async function deleteConversation(
  userId: string,
  conversationId: string,
): Promise<void> {
  const result = await prisma.conversation.deleteMany({
    where: { id: conversationId, userId },
  });
  if (result.count === 0) {
    throw new AppError("NOT_FOUND", 404, "Conversation not found.");
  }
}

export async function appendMessage(params: {
  userId: string;
  conversationId: string;
  role: "user" | "assistant" | "system_notice";
  content: string;
  mode?: string | null;
  toolTrace?: unknown[];
  cards?: unknown[];
}): Promise<ConciergeMessageDto> {
  const owned = await prisma.conversation.findFirst({
    where: { id: params.conversationId, userId: params.userId },
    select: { id: true, title: true },
  });
  if (!owned) {
    throw new AppError("NOT_FOUND", 404, "Conversation not found.");
  }

  const sanitizedContent =
    params.role === "user" ? params.content : redactForTrace(params.content);
  const toolTraceJson =
    params.toolTrace && params.toolTrace.length > 0
      ? JSON.stringify(redactObjectForTrace(params.toolTrace))
      : null;
  const cardsJson =
    params.cards && params.cards.length > 0
      ? JSON.stringify(redactObjectForTrace(params.cards))
      : null;

  const [msg] = await prisma.$transaction([
    prisma.message.create({
      data: {
        conversationId: params.conversationId,
        role: params.role,
        content: sanitizedContent,
        mode: params.mode ?? null,
        toolTraceJson,
        cardsJson,
      },
    }),
    prisma.conversation.update({
      where: { id: params.conversationId },
      data: {
        updatedAt: new Date(),
        ...(params.role === "user" && owned.title === "New Food Concierge Chat"
          ? { title: params.content.trim().slice(0, 60) }
          : {}),
      },
    }),
  ]);

  return {
    id: msg.id,
    role: msg.role as ConciergeMessageDto["role"],
    content: msg.content,
    mode: msg.mode,
    toolTrace: safeParseArray(msg.toolTraceJson),
    cards: safeParseArray(msg.cardsJson),
    createdAt: msg.createdAt.toISOString(),
  };
}
