import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { ActionsService } from '../actions/actions.service.js';
import { type AuthUser, CurrentUser } from '../auth/auth-user.js';
import { MemoryService } from './memory.service.js';

@Controller('conversations')
export class ConversationsController {
  constructor(
    private readonly memory: MemoryService,
    private readonly actions: ActionsService,
  ) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.memory.listConversations(user.id);
  }

  @Get(':sessionId')
  async get(
    @CurrentUser() user: AuthUser,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
  ) {
    const messages = await this.memory.getTranscript(sessionId, user.id);
    const actions = await this.actions.listForSession({ user, sessionId });
    return {
      messages,
      pendingActions: actions.filter((action) => action.status === 'PENDING'),
    };
  }
}
