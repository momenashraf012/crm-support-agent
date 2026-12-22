import { Injectable, Logger } from '@nestjs/common';
import { z } from 'zod';
import { ActionsService } from '../actions/actions.service.js';
import { CustomersService } from '../customers/customers.service.js';
import { TicketStatus } from '../generated/prisma/enums.js';
import { TicketsService } from '../tickets/tickets.service.js';
import { UsersService } from '../users/users.service.js';
import { type AgentTool, defineTool, type ToolContext } from './tool.js';

export interface ToolOutcome {
  ok: boolean;
  output: unknown;
}

const id = (description: string) => z.int32().positive().describe(description);

@Injectable()
export class ToolRegistryService {
  private readonly logger = new Logger(ToolRegistryService.name);
  private readonly tools: AgentTool[];

  constructor(
    tickets: TicketsService,
    users: UsersService,
    customers: CustomersService,
    actions: ActionsService,
  ) {
    // عايز tool جديدة؟ ضيفها هنا بس، والـ agent loop مش هيتغير.
    this.tools = [
      defineTool({
        name: 'get_ticket',
        description: 'Get the full details of one support ticket by its id.',
        input: z.object({ ticketId: id('The ticket id') }),
        run: async ({ ticketId }) =>
          (await tickets.findOne(ticketId)) ?? {
            error: `Ticket ${ticketId} was not found`,
          },
      }),
      defineTool({
        name: 'list_tickets',
        description:
          'List and count tickets, newest first (20 at most). Use null for a filter that you do not need.',
        // الـ strict mode بيطلب كل الحقول، عشان كده nullable مش optional
        input: z.object({
          status: z.enum(TicketStatus).nullable(),
          assignedUserId: id('Only tickets of this employee').nullable(),
          unassigned: z
            .boolean()
            .describe('true = only tickets that nobody handles yet'),
        }),
        run: ({ status, assignedUserId, unassigned }) =>
          tickets.list({
            status: status ?? undefined,
            assignedUserId: unassigned ? null : (assignedUserId ?? undefined),
          }),
      }),
      defineTool({
        name: 'get_user',
        description: 'Get an employee (name and email) by user id.',
        input: z.object({ userId: id('The employee user id') }),
        run: async ({ userId }) =>
          (await users.findOne(userId)) ?? {
            error: `User ${userId} was not found`,
          },
      }),
      defineTool({
        name: 'get_customer_history',
        description:
          'Get a customer and their latest 10 tickets by customer id.',
        input: z.object({ customerId: id('The customer id') }),
        run: async ({ customerId }) =>
          (await customers.findWithHistory(customerId)) ?? {
            error: `Customer ${customerId} was not found`,
          },
      }),
      defineTool({
        name: 'search_customers',
        description:
          'Find customers by a part of their name, email or company, with their latest tickets. ' +
          'Use it whenever the user mentions a customer by name. ' +
          'If nothing is found, try again with the name in the other alphabet (منى = Mona).',
        input: z.object({
          text: z.string().describe('One name is better than a full name'),
        }),
        run: async ({ text }) => {
          const found = await customers.search(text);
          return found.length > 0
            ? found
            : { error: `No customer matches "${text}"` };
        },
      }),
      defineTool({
        name: 'list_users',
        description:
          'List the employees (id, name, role). Use it to find the id of an employee from a name.',
        input: z.object({}),
        run: () => users.list(),
      }),

      // الـ 3 اللي تحت بيجهزوا التعديل بس. التنفيذ في ActionsService.confirm.
      defineTool({
        name: 'update_ticket_status',
        description:
          'Prepare a change of the status of a ticket. Nothing changes until the user confirms.',
        input: z.object({
          ticketId: id('The ticket id'),
          status: z.enum(TicketStatus).describe('The new status'),
        }),
        run: ({ ticketId, status }, context) =>
          actions.proposeStatus(context, ticketId, status),
      }),
      defineTool({
        name: 'assign_ticket',
        description:
          'Prepare the assignment of a ticket to an employee. Nothing changes until the user confirms.',
        input: z.object({
          ticketId: id('The ticket id'),
          userId: id('The id of the employee who gets the ticket'),
        }),
        run: ({ ticketId, userId }, context) =>
          actions.proposeAssignment(context, ticketId, userId),
      }),
      defineTool({
        name: 'save_reply_draft',
        description:
          'Prepare to save a reply draft on a ticket. It is never sent to the customer. Nothing is saved until the user confirms.',
        input: z.object({
          ticketId: id('The ticket id'),
          body: z.string().describe('The full text of the reply'),
        }),
        run: ({ ticketId, body }, context) =>
          actions.proposeReplyDraft(context, ticketId, body),
      }),
    ];
  }

  getDefinitions() {
    return this.tools.map((tool) => tool.definition);
  }

  /** عمرها ما بترمي error: الخطأ بيرجع للموديل عشان يتصرف، والتفاصيل في الـ log. */
  async execute(
    name: string,
    argsJson: string,
    context: ToolContext,
  ): Promise<ToolOutcome> {
    const tool = this.tools.find((item) => item.definition.name === name);
    if (!tool) {
      return { ok: false, output: { error: `Unknown tool: ${name}` } };
    }

    try {
      return {
        ok: true,
        output: await tool.execute(JSON.parse(argsJson), context),
      };
    } catch (error) {
      if (error instanceof z.ZodError || error instanceof SyntaxError) {
        return {
          ok: false,
          output: { error: 'Invalid arguments', details: error.message },
        };
      }
      this.logger.error(`Tool ${name} failed`, error);
      return { ok: false, output: { error: 'The tool failed. Try later.' } };
    }
  }
}
