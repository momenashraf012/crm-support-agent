import { Injectable } from '@nestjs/common';
import type { TicketStatus } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

export interface TicketFilter {
  status?: TicketStatus;
  /** null = محدش ماسكها، ومن غير قيمة = مش مهم. */
  assignedUserId?: number | null;
}

const MAX_TICKETS = 20;

@Injectable()
export class TicketsService {
  constructor(private readonly prisma: PrismaService) {}

  findOne(id: number) {
    return this.prisma.ticket.findUnique({
      where: { id },
      include: {
        customer: { select: { name: true, company: true } },
        replyDrafts: {
          orderBy: { id: 'desc' },
          take: 3,
          select: { body: true, authorId: true, createdAt: true },
        },
      },
    });
  }

  /** لصفحة التذاكر: بالأسماء بدل الأرقام. */
  async listForScreen(status?: TicketStatus) {
    const where = { status };
    const [total, tickets] = await Promise.all([
      this.prisma.ticket.count({ where }),
      this.prisma.ticket.findMany({
        where,
        orderBy: { id: 'desc' },
        take: 100,
        select: {
          id: true,
          subject: true,
          status: true,
          priority: true,
          updatedAt: true,
          customer: { select: { name: true } },
          assignedUser: { select: { id: true, name: true } },
        },
      }),
    ]);
    return { total, tickets };
  }

  // بيرجع العدد الكلي كمان، عشان الموديل ما يفتكرش إن الـ 20 دول هم كل التذاكر
  async list(filter: TicketFilter) {
    const [total, tickets] = await Promise.all([
      this.prisma.ticket.count({ where: filter }),
      this.prisma.ticket.findMany({
        where: filter,
        orderBy: { id: 'desc' },
        take: MAX_TICKETS,
        select: {
          id: true,
          subject: true,
          status: true,
          priority: true,
          customerId: true,
          customer: { select: { name: true } },
          assignedUserId: true,
        },
      }),
    ]);
    return { total, tickets };
  }
}
