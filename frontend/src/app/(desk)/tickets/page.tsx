import type { Metadata } from 'next';
import { FilterLinks, pick } from '@/components/filter-links';
import { readRequired } from '@/lib/backend';
import { formatDate, PRIORITY_LABEL, STATUS_LABEL } from '@/lib/labels';
import type { TicketRow } from '@/lib/types';

export const metadata: Metadata = { title: 'التذاكر' };

export default async function TicketsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string | string[] }>;
}) {
  const status = pick(STATUS_LABEL, (await searchParams).status);
  const { total, tickets } = await readRequired<{
    total: number;
    tickets: TicketRow[];
  }>(status ? `/tickets?status=${status}` : '/tickets');

  return (
    <div className="page">
      <header>
        <h1>التذاكر</h1>
        <FilterLinks path="/tickets" options={STATUS_LABEL} selected={status} />
      </header>
      {tickets.length === 0 ? (
        <p className="empty">مفيش تذاكر بالحالة دي.</p>
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>رقم</th>
                <th>الموضوع</th>
                <th>العميل</th>
                <th>الحالة</th>
                <th>الأهمية</th>
                <th>ماسكها</th>
                <th>آخر تعديل</th>
              </tr>
            </thead>
            <tbody>
              {tickets.map((ticket) => (
                <tr key={ticket.id}>
                  <td>{ticket.id}</td>
                  <td className="wide" dir="auto">
                    {ticket.subject}
                  </td>
                  <td>{ticket.customer.name}</td>
                  <td>
                    <span className="status" data-status={ticket.status}>
                      {STATUS_LABEL[ticket.status]}
                    </span>
                  </td>
                  <td>{PRIORITY_LABEL[ticket.priority]}</td>
                  <td>{ticket.assignedUser?.name ?? 'محدش'}</td>
                  <td>{formatDate(ticket.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {total > tickets.length && (
        <p className="empty">
          ظاهر أحدث {tickets.length} من {total}.
        </p>
      )}
    </div>
  );
}
