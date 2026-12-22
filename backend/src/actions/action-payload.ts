import { z } from 'zod';
import { TicketStatus } from '../generated/prisma/enums.js';

/** كل أنواع التعديلات. from = القيمة وقت الاقتراح، عشان نكشف لو حد غيرها قبل التأكيد. */
export const ActionPayloadSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('UPDATE_TICKET_STATUS'),
    ticketId: z.int(),
    from: z.enum(TicketStatus),
    to: z.enum(TicketStatus),
  }),
  z.object({
    type: z.literal('ASSIGN_TICKET'),
    ticketId: z.int(),
    from: z.int().nullable(),
    to: z.int(),
  }),
  z.object({
    type: z.literal('SAVE_REPLY_DRAFT'),
    ticketId: z.int(),
    body: z.string(),
  }),
]);

export type ActionPayload = z.infer<typeof ActionPayloadSchema>;
