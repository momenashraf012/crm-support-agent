import { Injectable, Logger } from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user.js';
import type { Prisma, RunStatus } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

const PAGE_SIZE = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class LogsService {
  private readonly logger = new Logger(LogsService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** لو التسجيل نفسه فشل، المستخدم لازم ياخد رده عادي. */
  async record(run: Prisma.AgentRunUncheckedCreateInput) {
    try {
      await this.prisma.agentRun.create({ data: run });
    } catch (error) {
      this.logger.error('Could not save the agent run', error);
    }
  }

  /** الموظف بيشوف سجله بس، والـ admin بيشوف الكل. */
  async list(user: AuthUser, filter: { status?: RunStatus; before?: number }) {
    const mine = user.role === 'ADMIN' ? {} : { userId: user.id };
    const [rows, lastDay, failed] = await Promise.all([
      this.prisma.agentRun.findMany({
        where: {
          ...mine,
          status: filter.status,
          id: filter.before ? { lt: filter.before } : undefined,
        },
        orderBy: { id: 'desc' },
        // واحد زيادة عشان نعرف لو فيه صفحة بعدها
        take: PAGE_SIZE + 1,
        include: { user: { select: { name: true } } },
      }),
      this.prisma.agentRun.aggregate({
        where: { ...mine, createdAt: { gte: new Date(Date.now() - DAY_MS) } },
        _count: true,
        _sum: { llmCalls: true, inputTokens: true, outputTokens: true },
      }),
      this.prisma.agentRun.count({
        where: {
          ...mine,
          status: { not: 'OK' },
          createdAt: { gte: new Date(Date.now() - DAY_MS) },
        },
      }),
    ]);

    const runs = rows.slice(0, PAGE_SIZE);
    return {
      runs,
      nextBefore: rows.length > PAGE_SIZE ? runs.at(-1)!.id : null,
      last24Hours: {
        questions: lastDay._count,
        failed,
        llmCalls: lastDay._sum.llmCalls ?? 0,
        tokens:
          (lastDay._sum.inputTokens ?? 0) + (lastDay._sum.outputTokens ?? 0),
      },
    };
  }
}
