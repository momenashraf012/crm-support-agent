import { Module } from '@nestjs/common';
import { ActionsModule } from '../actions/actions.module.js';
import { CustomersModule } from '../customers/customers.module.js';
import { TicketsModule } from '../tickets/tickets.module.js';
import { UsersModule } from '../users/users.module.js';
import { ToolRegistryService } from './tool-registry.service.js';

@Module({
  imports: [TicketsModule, UsersModule, CustomersModule, ActionsModule],
  providers: [ToolRegistryService],
  exports: [ToolRegistryService],
})
export class ToolsModule {}
