import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { z } from 'zod';
import { type AuthUser, CurrentUser } from '../auth/auth-user.js';
import { AgentService } from './agent.service.js';

const ChatSchema = z.object({
  message: z.string().trim().min(1).max(4000),
  // أول رسالة من غيره، والسيرفر بيرجعه. ابعته بعد كده عشان تكمل نفس المحادثة.
  sessionId: z.uuid().optional(),
});

@Controller('agent')
export class AgentController {
  constructor(private readonly agent: AgentService) {}

  @Post('chat')
  @HttpCode(200)
  chat(
    @CurrentUser() user: AuthUser,
    @Body({ schema: ChatSchema }) body: z.infer<typeof ChatSchema>,
  ) {
    return this.agent.chat(user, body.message, body.sessionId);
  }
}
