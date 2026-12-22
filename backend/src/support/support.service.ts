import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { cleanTicketCode, newTicketCode } from '../tickets/ticket-code.js';

export interface Complaint {
  name: string;
  email: string;
  company?: string;
  subject: string;
  description: string;
}

/** ناحية العميل. لو ضفت واتساب بعدين، هينادي نفس الدالة submit. */
@Injectable()
export class SupportService {
  constructor(private readonly prisma: PrismaService) {}

  async submit({ name, email, company, subject, description }: Complaint) {
    // عميل قديم أو جديد؟ update فاضية عن قصد: الإيميل مش متأكد منه،
    // فمحدش يقدر يغير بيانات عميل موجود من هنا
    const customer = await this.prisma.customer.upsert({
      where: { email },
      update: {},
      create: { name, email, company },
      select: { id: true },
    });
    const ticket = await this.prisma.ticket.create({
      data: {
        publicCode: newTicketCode(),
        subject,
        description,
        customerId: customer.id,
      },
      select: { publicCode: true },
    });
    // الرد واحد للعميل القديم والجديد، عشان ما نكشفش مين مسجل عندنا
    return { code: ticket.publicCode };
  }

  async track(typedCode: string) {
    const ticket = await this.prisma.ticket.findUnique({
      where: { publicCode: cleanTicketCode(typedCode) },
      select: { subject: true, status: true, createdAt: true },
    });
    if (!ticket) throw new NotFoundException('Ticket not found');
    return ticket;
  }
}
