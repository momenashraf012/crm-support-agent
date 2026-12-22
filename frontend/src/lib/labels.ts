import type { RunStatus, Step, TicketPriority, TicketStatus } from './types';

export const STATUS_LABEL: Record<TicketStatus, string> = {
  OPEN: 'مفتوحة',
  IN_PROGRESS: 'شغالين عليها',
  RESOLVED: 'اتحلت',
  CLOSED: 'مقفولة',
};

/** نفس الحالات، بكلام للعميل. */
export const CUSTOMER_STATUS: Record<TicketStatus, string> = {
  OPEN: 'وصلتنا، ومستنية موظف يبدأ فيها',
  IN_PROGRESS: 'بنشتغل عليها دلوقتي',
  RESOLVED: 'اتحلت',
  CLOSED: 'اتقفلت',
};

export const PRIORITY_LABEL: Record<TicketPriority, string> = {
  LOW: 'عادية',
  MEDIUM: 'متوسطة',
  HIGH: 'عاجلة',
};

export const RUN_LABEL: Record<RunStatus, string> = {
  OK: 'رد',
  GAVE_UP: 'ما وصلش لإجابة',
  FAILED: 'فشل',
};

const TOOL_LABEL: Record<string, (args: Record<string, unknown>) => string> = {
  get_ticket: (a) => `قرا تذكرة ${a.ticketId}`,
  list_tickets: () => 'دوّر في التذاكر',
  get_user: () => 'جاب بيانات الموظف',
  search_customers: (a) => `دوّر على العميل ${a.text}`,
  list_users: () => 'جاب قايمة الموظفين',
  get_customer_history: () => 'راجع تاريخ العميل',
  update_ticket_status: (a) => `جهّز تغيير حالة تذكرة ${a.ticketId}`,
  assign_ticket: (a) => `جهّز تسليم تذكرة ${a.ticketId}`,
  save_reply_draft: (a) => `جهّز مسودة رد لتذكرة ${a.ticketId}`,
};

/** اسم الـ tool بكلام مفهوم. لو tool جديدة مالهاش وصف، بيظهر اسمها زي ما هو. */
export function describeStep(step: Pick<Step, 'tool' | 'args'>): string {
  let args: Record<string, unknown> = {};
  try {
    args = JSON.parse(step.args) ?? {};
  } catch {
    // مدخلات مكسورة من الموديل: نعرض الاسم من غيرها
  }
  return TOOL_LABEL[step.tool]?.(args) ?? step.tool;
}

const number = new Intl.NumberFormat('en');
export const formatNumber = (value: number) => number.format(value);

export const formatDuration = (ms: number) =>
  ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`;

const date = new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'Africa/Cairo',
});
export const formatDate = (value: string) => date.format(new Date(value));

/** K7QF92MX بتتعرض K7QF-92MX. */
export const formatCode = (code: string) =>
  `${code.slice(0, 4)}-${code.slice(4)}`;
