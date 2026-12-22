'use client';

import { useState } from 'react';
import { ApiError, messageOf, post } from '@/lib/api';
import { STATUS_LABEL } from '@/lib/labels';
import type { PendingAction } from '@/lib/types';

const STAMP = { EXECUTED: 'اتنفذ', CANCELLED: 'اتلغى', EXPIRED: 'انتهى' };

/** إيصال التعديل. ده المكان الوحيد في الواجهة اللي بينفذ حاجة. */
export function ActionSlip({ action }: { action: PendingAction }) {
  const [status, setStatus] = useState(action.status);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { details } = action;

  async function decide(decision: 'confirm' | 'cancel') {
    setBusy(true);
    setError('');
    try {
      const result = await post<PendingAction>(
        `/actions/${action.id}/${decision}`,
      );
      setStatus(result.status);
    } catch (problem) {
      setError(messageOf(problem));
      if (problem instanceof ApiError && problem.status === 410)
        setStatus('EXPIRED');
    }
    setBusy(false);
  }

  return (
    <section className="slip" data-status={status} aria-label={action.summary}>
      <div className="slip-body">
        <h2>تذكرة {details.ticketId}</h2>
        {details.type === 'UPDATE_TICKET_STATUS' && (
          <p>
            الحالة تتغير من <del>{STATUS_LABEL[details.from]}</del> إلى{' '}
            <ins>{STATUS_LABEL[details.to]}</ins>
          </p>
        )}
        {details.type === 'ASSIGN_TICKET' && <p>{action.summary}</p>}
        {details.type === 'SAVE_REPLY_DRAFT' && (
          <>
            <p>تتحفظ مسودة الرد دي. مش هتتبعت للعميل.</p>
            <blockquote dir="auto">{details.body}</blockquote>
          </>
        )}
        {error && (
          <p className="problem" role="alert">
            {error}
          </p>
        )}
      </div>
      <div className="slip-stub" aria-live="polite">
        {status === 'PENDING' ? (
          <>
            <button
              className="button"
              disabled={busy}
              onClick={() => void decide('confirm')}
            >
              نفّذ
            </button>
            <button
              className="link-button"
              disabled={busy}
              onClick={() => void decide('cancel')}
            >
              الغي
            </button>
          </>
        ) : (
          <span className="stamp">{STAMP[status]}</span>
        )}
      </div>
    </section>
  );
}
