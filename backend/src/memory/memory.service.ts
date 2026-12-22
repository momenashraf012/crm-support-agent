import { Injectable, NotFoundException } from '@nestjs/common';
import type { ResponseInputItem } from 'openai/resources/responses/responses.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

export const HISTORY_LIMIT = 40;

@Injectable()
export class MemoryService {
  constructor(private readonly prisma: PrismaService) {}

  async getHistory(
    sessionId: string,
    userId: number,
  ): Promise<ResponseInputItem[]> {
    const conversation = await this.prisma.conversation.findUnique({
      where: { sessionId },
      select: { id: true, userId: true },
    });
    if (!conversation) return [];
    // 404 مش 403، عشان ما نأكدش إن المحادثة دي موجودة أصلًا
    if (conversation.userId !== userId) {
      throw new NotFoundException('Conversation not found');
    }

    // آخر 40 من الـ DB مباشرة، مش المحادثة كلها
    const rows = await this.prisma.conversationMessage.findMany({
      where: { conversationId: conversation.id },
      orderBy: { id: 'desc' },
      take: HISTORY_LIMIT,
      select: { payload: true },
    });
    const items = rows
      .reverse()
      .map((row) => row.payload as unknown as ResponseInputItem);
    return startAtUserMessage(items);
  }

  /** أحدث 50 محادثة، وعنوان كل واحدة أول سؤال فيها. */
  async listConversations(userId: number) {
    const conversations = await this.prisma.conversation.findMany({
      where: { userId },
      orderBy: { id: 'desc' },
      take: 50,
      select: {
        sessionId: true,
        createdAt: true,
        messages: {
          orderBy: { id: 'asc' },
          take: 1,
          select: { payload: true },
        },
      },
    });
    return conversations.map(({ messages, ...conversation }) => {
      const first = messages[0]?.payload as { content?: unknown } | undefined;
      const title = typeof first?.content === 'string' ? first.content : '';
      return { ...conversation, title: title.slice(0, 80) };
    });
  }

  /** المحادثة بالشكل اللي الواجهة محتاجاه: رسايل، ومع كل رد الـ tools بتاعته. */
  async getTranscript(sessionId: string, userId: number) {
    const conversation = await this.prisma.conversation.findUnique({
      where: { sessionId, userId },
      select: {
        messages: { orderBy: { id: 'desc' }, take: 200 },
      },
    });
    if (!conversation) throw new NotFoundException('Conversation not found');
    return toTranscript(
      conversation.messages
        .reverse()
        .map((row) => row.payload as unknown as ResponseInputItem),
    );
  }

  async save(sessionId: string, userId: number, items: ResponseInputItem[]) {
    // كتابة متداخلة = transaction واحدة: يا كله يتحفظ يا ولا حاجة
    const messages = {
      create: items.map((item) => ({
        payload: item as unknown as Prisma.InputJsonValue,
      })),
    };
    await this.prisma.conversation.upsert({
      where: { sessionId, userId },
      create: { sessionId, userId, messages },
      update: { messages },
    });
  }
}

/** القص ممكن يسيب نتيجة tool من غير الطلب بتاعها، وده بيخلي OpenAI يرفض الطلب. */
export function startAtUserMessage(
  items: ResponseInputItem[],
): ResponseInputItem[] {
  const start = items.findIndex(
    (item) => 'role' in item && item.role === 'user',
  );
  return start === -1 ? [] : items.slice(start);
}

export interface TranscriptMessage {
  role: 'user' | 'assistant';
  text: string;
  steps: { tool: string; args: string }[];
}

export function toTranscript(items: ResponseInputItem[]): TranscriptMessage[] {
  const transcript: TranscriptMessage[] = [];
  let steps: TranscriptMessage['steps'] = [];

  for (const item of startAtUserMessage(items)) {
    if ('role' in item && 'content' in item) {
      const text = textOf(item.content);
      if (item.role === 'user') {
        steps = [];
        transcript.push({ role: 'user', text, steps: [] });
      } else if (item.role === 'assistant' && text) {
        transcript.push({ role: 'assistant', text, steps });
        steps = [];
      }
    } else if (item.type === 'function_call') {
      steps.push({ tool: item.name, args: item.arguments });
    }
  }
  return transcript;
}

/** المحتوى بييجي نص، أو قايمة أجزاء من الموديل. */
function textOf(content: unknown): string {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content
    .map((part: { text?: unknown }) =>
      typeof part.text === 'string' ? part.text : '',
    )
    .join('');
}
