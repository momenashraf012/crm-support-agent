import { Module } from '@nestjs/common';
import { ActionsModule } from '../actions/actions.module.js';
import { ConversationsController } from './conversations.controller.js';
import { MemoryService } from './memory.service.js';

@Module({
  imports: [ActionsModule],
  controllers: [ConversationsController],
  providers: [MemoryService],
  exports: [MemoryService],
})
export class MemoryModule {}
