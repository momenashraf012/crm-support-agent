import { Controller, Get, Query } from '@nestjs/common';
import { z } from 'zod';
import { TicketStatus } from '../generated/prisma/enums.js';
import { TicketsService } from './tickets.service.js';

const QuerySchema = z.object({ status: z.enum(TicketStatus).optional() });

@Controller('tickets')
export class TicketsController {
  constructor(private readonly tickets: TicketsService) {}

  @Get()
  list(@Query({ schema: QuerySchema }) query: z.infer<typeof QuerySchema>) {
    return this.tickets.listForScreen(query.status);
  }
}
