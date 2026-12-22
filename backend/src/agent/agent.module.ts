import { Module } from '@nestjs/common';
import { ActionsModule } from '../actions/actions.module.js';
import { LlmModule } from '../llm/llm.module.js';
import { LogsModule } from '../logs/logs.module.js';
import { MemoryModule } from '../memory/memory.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { SkillsModule } from '../skills/skills.module.js';
import { ToolsModule } from '../tools/tools.module.js';
import { AgentController } from './agent.controller.js';
import { AgentService } from './agent.service.js';

@Module({
  imports: [
    PrismaModule,
    LlmModule,
    ToolsModule,
    SkillsModule,
    MemoryModule,
    ActionsModule,
    LogsModule,
  ],
  controllers: [AgentController],
  providers: [AgentService],
})
export class AgentModule {}
