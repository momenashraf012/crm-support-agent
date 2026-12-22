import type { AuthUser } from '../auth/auth-user.js';
import type { ActionPayload } from './action-payload.js';
import { whyNotAllowed } from './permissions.js';

const agent: AuthUser = { id: 1, name: 'a', email: 'a@a.co', role: 'AGENT' };
const admin: AuthUser = { ...agent, id: 9, role: 'ADMIN' };
const close: ActionPayload = {
  type: 'UPDATE_TICKET_STATUS',
  ticketId: 1,
  from: 'OPEN',
  to: 'CLOSED',
};
const giveTo = (to: number): ActionPayload => ({
  type: 'ASSIGN_TICKET',
  ticketId: 1,
  from: null,
  to,
});

describe('whyNotAllowed', () => {
  it.each([
    ['agent changes own ticket', agent, close, 1, true],
    ['agent changes a ticket of someone else', agent, close, 2, false],
    ['agent changes an unassigned ticket', agent, close, null, false],
    ['agent takes an unassigned ticket', agent, giveTo(1), null, true],
    ['agent takes a ticket of someone else', agent, giveTo(1), 2, false],
    ['agent gives a ticket to someone else', agent, giveTo(2), null, false],
    ['admin changes any ticket', admin, close, 2, true],
    ['admin assigns any ticket', admin, giveTo(2), 1, true],
  ])('%s', (_, user, payload, assignedUserId, allowed) => {
    expect(whyNotAllowed(user, payload, { assignedUserId }) === null).toBe(
      allowed,
    );
  });
});
