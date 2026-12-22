import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

// select صريح في كل مكان: الـ passwordHash عمره ما يوصل للـ API أو للموديل بالغلط
const SAFE_FIELDS = { id: true, name: true, email: true, role: true } as const;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  findOne(id: number) {
    return this.prisma.user.findUnique({ where: { id }, select: SAFE_FIELDS });
  }

  findByEmail(email: string) {
    return this.prisma.user.findUnique({
      where: { email },
      select: SAFE_FIELDS,
    });
  }

  list() {
    return this.prisma.user.findMany({
      select: { id: true, name: true, role: true },
      orderBy: { id: 'asc' },
      take: 50,
    });
  }

  /** للـ login بس. */
  async findPasswordHash(email: string): Promise<string | null> {
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { passwordHash: true },
    });
    return user?.passwordHash ?? null;
  }
}
