import type { Metadata } from 'next';
import { SupportNav } from '@/components/support-nav';
import { readPublic } from '@/lib/backend';
import { CUSTOMER_STATUS, formatDate } from '@/lib/labels';
import type { TicketStatus } from '@/lib/types';

export const metadata: Metadata = { title: 'تابع شكوتك' };

interface Tracked {
  subject: string;
  status: TicketStatus;
  createdAt: string;
}

export default async function TrackPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string | string[] }>;
}) {
  const { code: raw } = await searchParams;
  const code = typeof raw === 'string' ? raw.trim().slice(0, 20) : '';
  const ticket = code
    ? await readPublic<Tracked>(`/support/tickets/${encodeURIComponent(code)}`)
    : null;

  return (
    <main className="support">
      <SupportNav current="track" />
      <h1>شكوتك وصلت لفين؟</h1>
      <form>
        <label>
          كود المتابعة
          <input
            name="code"
            dir="ltr"
            placeholder="K7QF-92MX"
            defaultValue={code}
            maxLength={20}
            autoComplete="off"
            required
          />
        </label>
        <button className="button">اعرض الحالة</button>
      </form>
      {ticket && (
        <section className="receipt">
          <h2 dir="auto">{ticket.subject}</h2>
          <p>
            الحالة: <b>{CUSTOMER_STATUS[ticket.status]}</b>
          </p>
          <p>اتبعتت: {formatDate(ticket.createdAt)}</p>
        </section>
      )}
      {code && !ticket && (
        <p className="problem" role="alert">
          مفيش شكوى بالكود ده. راجع الحروف والأرقام وجرّب تاني.
        </p>
      )}
    </main>
  );
}
