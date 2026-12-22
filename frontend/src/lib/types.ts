// نفس الأشكال اللي الـ backend بيرجعها

export type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
export type TicketPriority = 'LOW' | 'MEDIUM' | 'HIGH';
export type RunStatus = 'OK' | 'GAVE_UP' | 'FAILED';

export interface User {
  id: number;
  name: string;
  email: string;
  role: 'AGENT' | 'ADMIN';
}

export interface Step {
  tool: string;
  args: string;
  ok?: boolean;
  durationMs?: number;
}

export interface Message {
  role: 'user' | 'assistant';
  text: string;
  steps: Step[];
}

export type ActionDetails =
  | {
      type: 'UPDATE_TICKET_STATUS';
      ticketId: number;
      from: TicketStatus;
      to: TicketStatus;
    }
  | {
      type: 'ASSIGN_TICKET';
      ticketId: number;
      from: number | null;
      to: number;
    }
  | { type: 'SAVE_REPLY_DRAFT'; ticketId: number; body: string };

export interface PendingAction {
  id: string;
  summary: string;
  status: 'PENDING' | 'EXECUTED' | 'CANCELLED' | 'EXPIRED';
  details: ActionDetails;
  expiresAt: string;
}

export interface ChatReply {
  reply: string;
  steps: Step[];
  pendingActions: PendingAction[];
}

export interface Conversation {
  sessionId: string;
  title: string;
}

export interface Transcript {
  messages: Message[];
  pendingActions: PendingAction[];
}

export interface TicketRow {
  id: number;
  subject: string;
  status: TicketStatus;
  priority: TicketPriority;
  updatedAt: string;
  customer: { name: string };
  assignedUser: { id: number; name: string } | null;
}

export interface Run {
  id: number;
  sessionId: string;
  question: string;
  skill: string | null;
  status: RunStatus;
  error: string | null;
  steps: (Step & { output: string })[];
  llmCalls: number;
  inputTokens: number;
  outputTokens: number;
  durationMs: number;
  createdAt: string;
  user: { name: string };
}

export interface LogsPage {
  runs: Run[];
  nextBefore: number | null;
  last24Hours: {
    questions: number;
    failed: number;
    llmCalls: number;
    tokens: number;
  };
}
