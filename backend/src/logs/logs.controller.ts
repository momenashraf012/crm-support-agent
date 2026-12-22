import { Controller, Get, Query } from '@nestjs/common';
import { z } from 'zod';
import { type AuthUser, CurrentUser } from '../auth/auth-user.js';
import { RunStatus } from '../generated/prisma/enums.js';
import { LogsService } from './logs.service.js';

const QuerySchema = z.object({
  status: z.enum(RunStatus).optional(),
  before: z.coerce.number().pipe(z.int32().positive()).optional(),
});

@Controller('logs')
export class LogsController {
  constructor(private readonly logs: LogsService) {}

  @Get()
  list(
    @CurrentUser() user: AuthUser,
    @Query({ schema: QuerySchema }) query: z.infer<typeof QuerySchema>,
  ) {
    return this.logs.list(user, query);
  }
}
