import {
  ConflictException,
  ForbiddenException,
  GoneException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user.js';
import type {
  PendingAction,
  Prisma,
  TicketStatus,
} from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { type ActionPayload, ActionPayloadSchema } from './action-payload.js';
import { whyNotAllowed } from './permissions.js';

const EXPIRES_AFTER_MS = 10 * 60 * 1000;
const MAX_DRAFT_LENGTH = 5000;

export interface ActionContext {
  user: AuthUser;
  sessionId: string;
}

/**
 * الـ agent بيقترح بس (propose). التنفيذ (confirm) بييجي من المستخدم
 * عن طريق endpoint لوحده، والموديل مالوش أي طريق ليه.
 */
@Injectable()
export class ActionsService {
  constructor(private readonly prisma: PrismaService) {}

  async proposeStatus(
    context: ActionContext,
    ticketId: number,
    to: TicketStatus,
  ) {
    const ticket = await this.findTicket(ticketId);
    if (!ticket) return notFound('Ticket', ticketId);
    if (ticket.status === to) {
      return { error: `Ticket ${ticketId} is already ${to}` };
    }
    return this.propose(
      context,
      ticket,
      { type: 'UPDATE_TICKET_STATUS', ticketId, from: ticket.status, to },
      `تغيير حالة تذكرة ${ticketId} من ${ticket.status} إلى ${to}`,
    );
  }

  async proposeAssignment(
    context: ActionContext,
    ticketId: number,
    userId: number,
  ) {
    const [ticket, assignee] = await Promise.all([
      this.findTicket(ticketId),
      this.prisma.user.findUnique({
        where: { id: userId },
        select: { name: true },
      }),
    ]);
    if (!ticket) return notFound('Ticket', ticketId);
    if (!assignee) return notFound('User', userId);
    if (ticket.assignedUserId === userId) {
      return { error: `Ticket ${ticketId} is already assigned to this user` };
    }
    return this.propose(
      context,
      ticket,
      {
        type: 'ASSIGN_TICKET',
        ticketId,
        from: ticket.assignedUserId,
        to: userId,
      },
      `تسليم تذكرة ${ticketId} إلى ${assignee.name}`,
    );
  }

  async proposeReplyDraft(
    context: ActionContext,
    ticketId: number,
    body: string,
  ) {
    const text = body.trim();
    if (!text || text.length > MAX_DRAFT_LENGTH) {
      return { error: `The draft must have 1 to ${MAX_DRAFT_LENGTH} letters` };
    }
    const ticket = await this.findTicket(ticketId);
    if (!ticket) return notFound('Ticket', ticketId);
    return this.propose(
      context,
      ticket,
      { type: 'SAVE_REPLY_DRAFT', ticketId, body: text },
      `حفظ مسودة رد على تذكرة ${ticketId}`,
    );
  }

  async listForSession({ user, sessionId }: ActionContext) {
    const actions = await this.prisma.pendingAction.findMany({
      where: { userId: user.id, sessionId },
      orderBy: { createdAt: 'desc' },
      take: 10,
    });
    return actions.map(toView);
  }

  async listPending(user: AuthUser) {
    const actions = await this.prisma.pendingAction.findMany({
      where: {
        userId: user.id,
        status: 'PENDING',
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });
    return actions.map(toView);
  }

  async confirm(user: AuthUser, id: string) {
    await this.findDecidable(user, id);

    // لو التنفيذ فشل، الـ transaction بترجع كل حاجة زي ما كانت
    const action = await this.prisma.$transaction(async (tx) => {
      const claimed = await this.claim(tx, user, id, 'EXECUTED');
      await this.execute(tx, user, ActionPayloadSchema.parse(claimed.payload));
      return claimed;
    });
    return toView(action);
  }

  async cancel(user: AuthUser, id: string) {
    await this.findDecidable(user, id);
    return toView(await this.claim(this.prisma, user, id, 'CANCELLED'));
  }

  private findTicket(id: number) {
    return this.prisma.ticket.findUnique({
      where: { id },
      select: { status: true, assignedUserId: true },
    });
  }

  private async propose(
    { user, sessionId }: ActionContext,
    ticket: { assignedUserId: number | null },
    payload: ActionPayload,
    summary: string,
  ) {
    const reason = whyNotAllowed(user, payload, ticket);
    if (reason) return { error: reason };

    // لو الموديل كرر نفس الطلب، نرجع القديم بدل ما نعمل اتنين
    const existing = await this.prisma.pendingAction.findFirst({
      where: {
        userId: user.id,
        sessionId,
        status: 'PENDING',
        expiresAt: { gt: new Date() },
        payload: { equals: payload },
      },
    });
    if (!existing) {
      await this.prisma.pendingAction.create({
        data: {
          userId: user.id,
          sessionId,
          summary,
          payload,
          expiresAt: new Date(Date.now() + EXPIRES_AFTER_MS),
        },
      });
    }
    return { result: 'NOT_DONE_YET_WAITING_FOR_USER_CONFIRMATION', summary };
  }

  /** بيدي سبب واضح للرفض. المنع الفعلي للتنفيذ مرتين في claim. */
  private async findDecidable(user: AuthUser, id: string) {
    const action = await this.prisma.pendingAction.findFirst({
      where: { id, userId: user.id },
    });
    if (!action) throw new NotFoundException('Action not found');
    if (action.status !== 'PENDING') {
      throw new ConflictException(`This action is already ${action.status}`);
    }
    if (action.expiresAt <= new Date()) {
      throw new GoneException('This action has expired. Ask the agent again');
    }
  }

  /** update بشرط: لو المستخدم داس مرتين بسرعة، واحدة بس هي اللي تكسب. */
  private async claim(
    db: Prisma.TransactionClient,
    user: AuthUser,
    id: string,
    status: 'EXECUTED' | 'CANCELLED',
  ) {
    const [action] = await db.pendingAction.updateManyAndReturn({
      where: {
        id,
        userId: user.id,
        status: 'PENDING',
        expiresAt: { gt: new Date() },
      },
      data: { status, decidedAt: new Date() },
    });
    if (!action) throw new ConflictException('This action was already decided');
    return action;
  }

  private async execute(
    tx: Prisma.TransactionClient,
    user: AuthUser,
    payload: ActionPayload,
  ) {
    const { ticketId } = payload;
    const ticket = await tx.ticket.findUnique({
      where: { id: ticketId },
      select: { assignedUserId: true },
    });
    if (!ticket) throw new NotFoundException('Ticket not found');

    // الصلاحيات تاني وقت التنفيذ، لأنها ممكن تكون اتغيرت بعد الاقتراح
    const reason = whyNotAllowed(user, payload, ticket);
    if (reason) throw new ForbiddenException(reason);

    // نفس الموظف اللي الصلاحية اتحسبت عليه لازم يفضل موجود لحظة التعديل
    const { assignedUserId } = ticket;
    switch (payload.type) {
      case 'UPDATE_TICKET_STATUS': {
        const { count } = await tx.ticket.updateMany({
          where: { id: ticketId, assignedUserId, status: payload.from },
          data: { status: payload.to },
        });
        return assertUnchanged(count);
      }
      case 'ASSIGN_TICKET': {
        const { count } = await tx.ticket.updateMany({
          where: { id: ticketId, assignedUserId: payload.from },
          data: { assignedUserId: payload.to },
        });
        return assertUnchanged(count);
      }
      case 'SAVE_REPLY_DRAFT':
        await tx.replyDraft.create({
          data: { ticketId, authorId: user.id, body: payload.body },
        });
    }
  }
}

function assertUnchanged(count: number) {
  if (count === 0) {
    throw new ConflictException(
      'The ticket was changed by someone else. Ask the agent again',
    );
  }
}

function notFound(what: string, id: number) {
  return { error: `${what} ${id} was not found` };
}

function toView(action: PendingAction) {
  const expired = action.status === 'PENDING' && action.expiresAt <= new Date();
  return {
    id: action.id,
    summary: action.summary,
    status: expired ? ('EXPIRED' as const) : action.status,
    details: action.payload,
    expiresAt: action.expiresAt,
  };
}
