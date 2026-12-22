import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class CustomersService {
  constructor(private readonly prisma: PrismaService) {}

  /** بحث بجزء من الاسم أو الإيميل أو الشركة، ومع كل عميل آخر تذاكره. */
  async search(text: string) {
    const wanted = text.trim();
    if (!wanted) return [];
    // بنوحّد أ إ آ مع ا، و ى مع ي، و ة مع ه، لأن الناس بتكتبهم بأكتر من شكل
    const rows = await this.prisma.$queryRaw<{ id: number }[]>`
      SELECT "id" FROM "Customer"
      WHERE position(
        translate(lower(${wanted}), 'أإآىة', 'ااايه') IN
        translate(lower(concat_ws(' ', "name", "email", "company")), 'أإآىة', 'ااايه')
      ) > 0
      ORDER BY "id" DESC
      LIMIT 10`;
    return this.prisma.customer.findMany({
      where: { id: { in: rows.map((row) => row.id) } },
      orderBy: { id: 'desc' },
      include: {
        tickets: {
          orderBy: { id: 'desc' },
          take: 5,
          select: {
            id: true,
            subject: true,
            status: true,
            assignedUserId: true,
          },
        },
      },
    });
  }

  findWithHistory(id: number) {
    return this.prisma.customer.findUnique({
      where: { id },
      include: {
        _count: { select: { tickets: true } },
        tickets: {
          orderBy: { id: 'desc' },
          take: 10,
          select: { id: true, subject: true, status: true, createdAt: true },
        },
      },
    });
  }
}
