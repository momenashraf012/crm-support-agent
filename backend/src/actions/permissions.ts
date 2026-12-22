import type { AuthUser } from '../auth/auth-user.js';
import type { ActionPayload } from './action-payload.js';

/**
 * كل قواعد الصلاحيات في مكان واحد. بترجع سبب الرفض، أو null لو مسموح.
 * الـ ADMIN يعمل أي حاجة. الـ AGENT يعدل تذاكره بس، ويستلم لنفسه تذكرة محدش ماسكها.
 */
export function whyNotAllowed(
  user: AuthUser,
  payload: ActionPayload,
  ticket: { assignedUserId: number | null },
): string | null {
  if (user.role === 'ADMIN') return null;

  if (payload.type === 'ASSIGN_TICKET') {
    return ticket.assignedUserId === null && payload.to === user.id
      ? null
      : 'You can only take an unassigned ticket for yourself. Only an admin can assign other tickets.';
  }
  return ticket.assignedUserId === user.id
    ? null
    : 'You can only change tickets that are assigned to you.';
}
