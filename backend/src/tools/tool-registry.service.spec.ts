import { Logger } from '@nestjs/common';
import type { ActionsService } from '../actions/actions.service.js';
import type { CustomersService } from '../customers/customers.service.js';
import type { TicketsService } from '../tickets/tickets.service.js';
import type { UsersService } from '../users/users.service.js';
import type { ToolContext } from './tool.js';
import { ToolRegistryService } from './tool-registry.service.js';

const context: ToolContext = {
  user: { id: 7, name: 'Sara', email: 's@example.com', role: 'AGENT' },
  sessionId: 'session',
};

function setup() {
  const findOne = vi.fn();
  const list = vi.fn().mockResolvedValue({ total: 0, tickets: [] });
  const proposeStatus = vi.fn().mockResolvedValue({ result: 'WAITING' });
  const registry = new ToolRegistryService(
    { findOne, list } as unknown as TicketsService,
    {} as UsersService,
    {} as CustomersService,
    { proposeStatus } as unknown as ActionsService,
  );
  return { registry, findOne, list, proposeStatus };
}

describe('ToolRegistryService', () => {
  it('waits for async tools', async () => {
    const { registry, findOne } = setup();
    findOne.mockResolvedValue({ id: 1 });
    expect(
      await registry.execute('get_ticket', '{"ticketId":1}', context),
    ).toEqual({
      ok: true,
      output: { id: 1 },
    });
  });

  it('tells the model when a ticket does not exist', async () => {
    const { registry, findOne } = setup();
    findOne.mockResolvedValue(null);
    const { output } = await registry.execute(
      'get_ticket',
      '{"ticketId":99}',
      context,
    );
    expect(output).toEqual({ error: 'Ticket 99 was not found' });
  });

  it.each([
    ['get_ticket', 'not json'],
    ['get_ticket', '{"ticketId":"1 OR 1=1"}'],
    ['delete_everything', '{}'],
  ])('rejects a bad call: %s %s', async (name, args) => {
    const { registry, findOne } = setup();
    expect((await registry.execute(name, args, context)).ok).toBe(false);
    expect(findOne).not.toHaveBeenCalled();
  });

  it('hides internal errors from the model', async () => {
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const { registry, findOne } = setup();
    findOne.mockRejectedValue(new Error('password=secret'));
    const result = await registry.execute(
      'get_ticket',
      '{"ticketId":1}',
      context,
    );
    expect(result.ok).toBe(false);
    expect(JSON.stringify(result)).not.toContain('secret');
  });

  it('turns null filters into no filter', async () => {
    const { registry, list } = setup();
    await registry.execute(
      'list_tickets',
      '{"status":"OPEN","assignedUserId":null,"unassigned":false}',
      context,
    );
    expect(list).toHaveBeenCalledWith({
      status: 'OPEN',
      assignedUserId: undefined,
    });

    await registry.execute(
      'list_tickets',
      '{"status":null,"assignedUserId":null,"unassigned":true}',
      context,
    );
    expect(list).toHaveBeenLastCalledWith({
      status: undefined,
      assignedUserId: null,
    });
  });

  it('takes the user from the server, not from the model', async () => {
    const { registry, proposeStatus } = setup();
    await registry.execute(
      'update_ticket_status',
      '{"ticketId":1,"status":"CLOSED","userId":1,"role":"ADMIN"}',
      context,
    );
    expect(proposeStatus).toHaveBeenCalledWith(context, 1, 'CLOSED');
  });

  it('gives OpenAI strict schemas', () => {
    for (const { strict, parameters } of setup().registry.getDefinitions()) {
      expect(strict).toBe(true);
      expect(parameters).toMatchObject({ additionalProperties: false });
      expect(parameters?.required).toEqual(
        Object.keys(parameters?.properties as object),
      );
    }
  });
});
